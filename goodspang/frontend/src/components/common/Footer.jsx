import './Footer.css';
import { Link } from 'react-router-dom';

const Footer = () => {
    return (
        <footer className="site-footer">
            <div className="footer-inner">
                <div className="footer-brand">
                    <h3>GoodsPang</h3>
                    <p>AI 기반 커스텀 굿즈 제작 플랫폼</p>
                </div>

                <div className="footer-links">
                    <Link to="/">홈</Link>
                    <Link to="/guide">이용 가이드</Link>
                    <Link to="/goods">굿즈샵</Link>
                    <Link to="/custom/product">상품 커스텀</Link>
                    <Link to="/custom/design">디자인 제작</Link>
                    <Link to="/mypage">마이페이지</Link>
                </div>

                <div className="footer-meta">
                    <p>© 2026 GoodsPang. All rights reserved.</p>
                    <p>문의 / 이용약관 / 개인정보처리방침</p>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
