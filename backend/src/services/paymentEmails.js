// Customer emails about pay-now (QR) payments: confirmed, rejected, refunded,
// and orders cancelled because a rejected payment was not resubmitted.
const brand = require('../config/brand');
const { sendEmail } = require('./email.service');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => `${brand.currencySymbol} ${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const siteUrl = () => (process.env.CLIENT_URL || brand.url || '').replace(/\/+$/, '');

const layout = (title, bodyHtml) => `
  <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif; color: #1f2937;">
    <h1 style="color: ${brand.emailAccent}; font-size: 22px;">${esc(title)}</h1>
    ${bodyHtml}
    <p style="margin-top: 30px; color: #6b7280; font-size: 12px;">&copy; ${new Date().getFullYear()} ${esc(brand.name)}</p>
  </div>`;

const orderLink = (order) => {
  const base = siteUrl();
  return base
    ? `<p><a href="${esc(base)}/account/orders/${esc(order._id)}" style="display: inline-block; background: ${brand.emailAccent}; color: #fff; padding: 10px 18px; border-radius: 6px; text-decoration: none;">View your order</a></p>`
    : '';
};

const customerEmail = (order) => order?.shippingDetails?.email || order?.user?.email;

// Called after an admin changes the payment status
const sendPaymentStatusEmail = async (order, status, note) => {
  const to = customerEmail(order);
  if (!to) return;
  const number = esc(order.orderNumber);
  let subject;
  let body;
  if (status === 'paid') {
    subject = `Payment confirmed for order ${order.orderNumber}`;
    body = `<p>We have confirmed your payment of <strong>${money(order.total)}</strong> for order <strong>${number}</strong>. We will let you know when it ships.</p>`;
  } else if (status === 'failed') {
    subject = `We could not confirm your payment for order ${order.orderNumber}`;
    body = `<p>We could not confirm your payment of <strong>${money(order.total)}</strong> for order <strong>${number}</strong>.</p>
      ${note ? `<p><strong>Reason:</strong> ${esc(note)}</p>` : ''}
      <p>If you have paid, please open your order and upload a clear screenshot with the correct ${esc(brand.payNow.referenceLabel.toLowerCase())}.${brand.payNow.autoCancelAfterDays ? ` If we do not receive it within ${brand.payNow.autoCancelAfterDays} days, the order will be cancelled.` : ''}</p>`;
  } else if (status === 'refunded') {
    subject = `Refund for order ${order.orderNumber}`;
    body = `<p>Your payment for order <strong>${number}</strong> has been refunded.</p>${note ? `<p>${esc(note)}</p>` : ''}`;
  } else {
    return; // no email for pending/processing
  }
  await sendEmail({ to, subject, html: layout(subject, body + orderLink(order)) });
};

// Called when the system cancels an order whose rejected payment was not resubmitted
const sendPaymentExpiredEmail = async (order) => {
  const to = customerEmail(order);
  if (!to) return;
  const subject = `Order ${order.orderNumber} has been cancelled`;
  const body = `<p>Order <strong>${esc(order.orderNumber)}</strong> has been cancelled because we could not confirm the payment and no new payment proof was received within ${brand.payNow.autoCancelAfterDays} days.</p>
    <p>If you believe you have paid, please reply to this email or contact us${brand.contact?.supportEmail ? ` at ${esc(brand.contact.supportEmail)}` : ''}.</p>`;
  await sendEmail({ to, subject, html: layout(subject, body + orderLink(order)) });
};

// Called when a customer sends new proof after a rejection
const sendPaymentResubmittedToAdmins = async (order, adminEmails) => {
  const list = (adminEmails || []).filter(Boolean);
  if (!list.length) return;
  const base = siteUrl();
  const subject = `New payment proof to check - ${order.orderNumber}`;
  const body = `<p>The customer has sent new payment proof for order <strong>${esc(order.orderNumber)}</strong> (${money(order.total)}) after it was not confirmed.</p>
    <p><strong>${esc(brand.payNow.referenceLabel)}:</strong> ${esc(order.paymentReference)}</p>
    ${base ? `<p><a href="${esc(base)}/admin/orders/${esc(order._id)}" style="color: ${brand.emailAccent};">Open the order</a></p>` : ''}`;
  await Promise.all(list.map(to => sendEmail({ to, subject, html: layout(subject, body) })));
};

module.exports = { sendPaymentStatusEmail, sendPaymentExpiredEmail, sendPaymentResubmittedToAdmins };
