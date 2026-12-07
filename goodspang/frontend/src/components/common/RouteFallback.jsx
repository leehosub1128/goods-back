import './RouteFallback.css';

const RouteFallback = () => {
    return (
        <div className="route-fallback" role="status" aria-live="polite">
            <div className="route-fallback-spinner" />
            <p>페이지를 불러오는 중입니다.</p>
        </div>
    );
};

export default RouteFallback;
