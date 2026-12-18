export function NoticeDialog({ message, onClose }) {
  if (!message) return null;

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="noticeTitle" aria-describedby="noticeMessage">
        <div className="dialog-icon" aria-hidden="true">i</div>
        <h2 id="noticeTitle">Secret Service</h2>
        <p id="noticeMessage">{message}</p>
        <button className="dialog-primary" type="button" onClick={onClose}>OK</button>
      </div>
    </div>
  );
}

export function ConfirmDialog({ confirmation, onResolve }) {
  if (!confirmation) return null;

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onResolve(false)}>
      <div className="dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle" aria-describedby="confirmMessage">
        <div className="dialog-icon dialog-icon-warning" aria-hidden="true">?</div>
        <h2 id="confirmTitle">{confirmation.title || "Please confirm"}</h2>
        <p id="confirmMessage">{confirmation.message}</p>
        <div className="dialog-actions">
          <button className="dialog-secondary" type="button" onClick={() => onResolve(false)}>
            {confirmation.cancelLabel || "Cancel"}
          </button>
          <button className="dialog-primary" type="button" onClick={() => onResolve(true)}>
            {confirmation.confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
