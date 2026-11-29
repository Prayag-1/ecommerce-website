import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { payNow } from '../../config/brand';
import { useResubmitPaymentProof } from '../../hooks/queries/useOrderQueries';

const MAX_BYTES = 5 * 1024 * 1024;

// Shown on the customer's order page when an online (QR) payment was not
// confirmed: the reason from the shop, and a form to send new proof.
const ResubmitPaymentProof = ({ order }) => {
  const [file, setFile] = useState(null);
  const [reference, setReference] = useState('');
  const mutation = useResubmitPaymentProof();

  const history = Array.isArray(order.paymentHistory) ? order.paymentHistory : [];
  const rejection = [...history].reverse().find(h => h.status === 'failed');
  const deadline = rejection?.at && payNow.autoCancelAfterDays
    ? new Date(new Date(rejection.at).getTime() + payNow.autoCancelAfterDays * 24 * 60 * 60 * 1000)
    : null;

  const handleFile = (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return setFile(null);
    if (!['image/jpeg', 'image/png'].includes(picked.type)) {
      toast.error('Please choose a JPG or PNG image');
      e.target.value = '';
      return setFile(null);
    }
    if (picked.size > MAX_BYTES) {
      toast.error('The image must be smaller than 5 MB');
      e.target.value = '';
      return setFile(null);
    }
    setFile(picked);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error('Please choose a screenshot of your payment');
    if (reference.trim().length < 4) return toast.error(`Please enter the ${payNow.referenceLabel}`);
    try {
      await mutation.mutateAsync({ orderId: order._id, file, paymentReference: reference.trim() });
      toast.success('Thanks, we will check your new payment proof');
      setFile(null);
      setReference('');
    } catch (err) {
      toast.error(err.message || 'Could not send your payment proof');
    }
  };

  return (
    <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-4">
      <p className="text-sm font-medium text-red-800">We could not confirm your payment.</p>
      {rejection?.note && (
        <p className="mt-1 text-sm text-red-700"><span className="font-medium">Reason:</span> {rejection.note}</p>
      )}
      <p className="mt-1 text-sm text-red-700">
        If you have paid, send a clear screenshot and the correct {payNow.referenceLabel.toLowerCase()}.
        {deadline && ` Otherwise the order will be cancelled after ${deadline.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}.`}
      </p>
      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <div>
          <label htmlFor="resubmit-reference" className="block text-sm font-medium text-gray-700">{payNow.referenceLabel}</label>
          <input
            id="resubmit-reference"
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            maxLength={64}
            autoComplete="off"
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
          {payNow.referenceHint && <p className="mt-1 text-xs text-gray-500">{payNow.referenceHint}</p>}
        </div>
        <div>
          <label htmlFor="resubmit-file" className="block text-sm font-medium text-gray-700">Payment screenshot (JPG or PNG, up to 5 MB)</label>
          <input
            id="resubmit-file"
            type="file"
            accept="image/jpeg,image/png"
            onChange={handleFile}
            className="mt-1 block w-full text-sm text-gray-700 file:mr-3 file:rounded-md file:border-0 file:bg-primary-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-primary-700"
          />
        </div>
        <button
          type="submit"
          disabled={mutation.isPending}
          className="inline-flex items-center rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-60"
        >
          {mutation.isPending ? 'Sending...' : 'Send new payment proof'}
        </button>
      </form>
    </div>
  );
};

export default ResubmitPaymentProof;
