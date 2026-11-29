import React from 'react';
import { Link } from 'react-router-dom';

// One empty-state style: icon, a plain sentence, and the next step.
// Accepts the newer props (text, actionTo/actionLabel, secondaryTo/Label,
// icon as a component) and the older ones (description, actionText/
// actionLink, onActionClick, icon as an element).
const EmptyState = ({
  icon,
  title,
  text,
  description,
  actionTo,
  actionLabel,
  actionText,
  actionLink,
  onActionClick,
  secondaryTo,
  secondaryLabel
}) => {
  const body = text ?? description;
  const to = actionTo ?? actionLink;
  const label = actionLabel ?? actionText;
  let iconNode = null;
  if (React.isValidElement(icon)) {
    iconNode = <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 [&_*]:!bg-transparent [&_svg]:!h-5 [&_svg]:!w-5 [&_svg]:!text-gray-700">{icon}</span>;
  } else if (icon) {
    const Icon = icon;
    iconNode = (
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700">
        <Icon className="h-5 w-5" />
      </span>
    );
  }

  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      {iconNode}
      <h2 className="mt-4 section-title">{title}</h2>
      {body && <p className="mt-1.5 max-w-sm text-sm text-gray-600">{body}</p>}
      {(to || onActionClick || secondaryTo) && (
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {to && label && <Link to={to} className="btn-primary">{label}</Link>}
          {!to && onActionClick && label && (
            <button type="button" onClick={onActionClick} className="btn-primary">{label}</button>
          )}
          {secondaryTo && <Link to={secondaryTo} className="btn-outline">{secondaryLabel}</Link>}
        </div>
      )}
    </div>
  );
};

export default EmptyState;
