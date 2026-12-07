import './PageControls.css';

export default function PageControls({ page, totalPages = 1, onChange, disabled = false }) {
    return <nav aria-label="목록 페이지" className="page-controls">
        <button type="button" disabled={disabled || page <= 0} onClick={() => onChange(page - 1)}>이전</button>
        <span aria-live="polite">{page + 1} / {Math.max(1, totalPages)}</span>
        <button type="button" disabled={disabled || page + 1 >= totalPages} onClick={() => onChange(page + 1)}>다음</button>
    </nav>;
}
