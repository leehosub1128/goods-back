import './AlertModal.css';

const AlertModal = ({ open, title = '알림', message, onClose }) => {
    if (!open) {
        return null;
    }

    return (
        <div className="alert-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <div
                className="alert-modal"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="alert-modal-title"
                aria-describedby="alert-modal-message"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="alert-modal-header">
                    <p id="alert-modal-title">{title}</p>
                </div>
                <div className="alert-modal-body">
                    <p id="alert-modal-message">{message}</p>
                </div>
                <div className="alert-modal-actions">
                    <button type="button" className="alert-modal-confirm" onClick={onClose}>
                        확인
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AlertModal;
