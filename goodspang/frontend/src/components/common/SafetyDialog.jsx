import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import './SafetyDialog.css';

export default function SafetyDialog({ title, onClose, busy = false, children, className = '' }) {
    const ref = useRef(null);
    const titleId = useId();
    useEffect(() => {
        const previous = document.activeElement;
        const dialog = ref.current;
        if (dialog.showModal) dialog.showModal();
        else dialog.setAttribute('open', '');
        return () => { dialog.close?.(); previous?.focus?.(); };
    }, []);
    return createPortal(<dialog ref={ref} className={`safety-dialog ${className}`} aria-labelledby={titleId}
        onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
        <header><h2 id={titleId}>{title}</h2><button type="button" disabled={busy} onClick={onClose} aria-label="닫기">닫기</button></header>
        {children}
    </dialog>, document.body);
}
