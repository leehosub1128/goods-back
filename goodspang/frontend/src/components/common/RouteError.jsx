import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import './RouteError.css';

export default function RouteError() {
    const error = useRouteError();
    const notFound = isRouteErrorResponse(error) && error.status === 404;
    return (
        <main className="route-error" aria-labelledby="route-error-title">
            <section className="route-error-card">
                <Link to="/" className="route-error-brand">GoodsPang</Link>
                <p className="route-error-code">{notFound ? '404' : '잠시만요'}</p>
                <h1 id="route-error-title">{notFound ? '페이지를 찾을 수 없어요' : '화면을 불러오지 못했어요'}</h1>
                <p>{notFound ? '주소가 변경되었거나 존재하지 않는 페이지입니다.' : '연결 상태를 확인해주세요. 업데이트 중이라면 새로고침으로 해결될 수 있습니다.'}</p>
                {!notFound && <p>새로고침하면 저장하지 않은 작업이 사라질 수 있습니다. 저장·결제 중이었다면 내역을 먼저 확인해주세요.</p>}
                <div className="route-error-actions">
                    {!notFound && <button type="button" onClick={() => window.location.reload()}>새로고침</button>}
                    <Link to="/">홈으로 이동</Link>
                    {!notFound && <Link to="/mypage">내역 확인</Link>}
                </div>
            </section>
        </main>
    );
}
