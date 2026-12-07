import { Link } from 'react-router-dom';
import './GuidePage.css';

const guides = [
    { id: 'start', title: '1. 상품과 디자인 둘러보기', image: 'home', path: '/goods', action: '굿즈샵 열기', steps: ['메인 화면의 Shop by Category에서 상품 종류 또는 Design을 선택하세요.', 'Design에는 관리자가 승인한 디자인이 표시됩니다. 검색과 카테고리 필터를 함께 사용할 수 있습니다.'] },
    { id: 'signup', title: '2. 약관 확인하고 가입하기', image: 'signup', path: '/signup', action: '회원가입 열기', steps: ['약관 동의 탭에서 각 항목의 내용을 펼쳐 확인하세요. 필수 두 항목에 동의하면 다음 단계로 이동할 수 있습니다.', '선택 알림 수신은 동의하지 않아도 됩니다. 정보 입력 탭에서 계정·프로필을 작성하고 닉네임 중복확인 후 가입하세요. 소셜 가입에도 같은 동의 단계가 적용됩니다.'] },
    { id: 'studio', title: '3. 나만의 디자인 만들기', image: 'studio', path: '/custom/design', action: '디자인 편집기 열기', steps: ['로그인한 뒤 디자인 제작 화면에서 이미지·텍스트를 배치하세요.', '시안을 저장하면 마이페이지에서 다시 확인할 수 있습니다. 저장과 공개 등록 신청은 다른 단계이며, 신청한 디자인은 관리자 승인 후 공개됩니다.'] },
    { id: 'store', title: '4. 디자이너 팔로우하기', image: 'store', path: '/designers', action: '디자이너 둘러보기', steps: ['디자이너 스토어의 팔로우 버튼을 누르면 팔로잉 상태로 바뀝니다. 다시 누르면 해제됩니다.', '로그인이 필요하며 자신의 스토어에는 팔로우 버튼이 표시되지 않습니다. 스토어에서는 공개 굿즈와 디자인도 볼 수 있습니다.'] },
    { id: 'connections', title: '5. 팔로워·팔로잉 관리하기', image: 'connections', path: '/mypage/follows', action: '팔로우 관리 열기', steps: ['마이페이지의 팔로워 · 팔로잉 관리 버튼으로 들어가세요.', '팔로잉 탭에는 내가 팔로우한 회원, 팔로워 탭에는 나를 팔로우한 회원이 표시됩니다. 스토어 이동과 맞팔로우·해제를 할 수 있고, 목록이 길면 이전·다음 페이지를 사용하세요.'] },
    { id: 'mypage', title: '6. 저장 내역과 주문 확인하기', image: 'mypage', path: '/mypage', action: '마이페이지 열기', steps: ['마이페이지에서 AI 이미지·디자인·상품 탭을 바꾸며 저장 내역을 확인하세요.', '등록 신청 진행 상태, 주문 내역, 배송지, 프로필과 스토어 설정을 관리할 수 있습니다. 결제 전에는 상품·옵션·시안·금액·배송 정보를 다시 확인하세요.'] },
];

export default function GuidePage() {
    return <div className="page guide-page">
        <header className="page-header"><span className="guide-eyebrow">GOODSPANG GUIDE</span><h1>처음부터 함께하는 이용 가이드</h1><p>탐색부터 제작, 팔로우와 내역 관리까지 화면을 보며 따라 해 보세요.</p><p className="guide-note">이미지는 로컬 시연 환경에서 촬영했습니다. 예시 데이터이며 실제 등록 상품이나 운영 계정이 아닙니다.</p></header>
        <nav className="guide-nav" aria-label="이용 가이드 목차">{guides.map((guide) => <a href={`#${guide.id}`} key={guide.id}>{guide.title}</a>)}</nav>
        <div className="guide-sections">{guides.map((guide) => <section key={guide.id} id={guide.id} className="guide-section">
            <div className="guide-copy"><h2>{guide.title}</h2><ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol><Link to={guide.path} className="guide-link">{guide.action} →</Link></div>
            <figure><a href={`/images/guide/${guide.image}.jpg`} target="_blank" rel="noreferrer" aria-label={`${guide.title} 화면 크게 보기 (새 탭)`}><img src={`/images/guide/${guide.image}.jpg`} alt={`${guide.title} 실제 화면`} loading="lazy" width="1280" height="900" /></a><figcaption>GoodsPang 화면 예시 · 2026.10 · 이미지를 누르면 크게 볼 수 있습니다.</figcaption></figure>
        </section>)}</div>
    </div>;
}
