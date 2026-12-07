import { NavLink } from 'react-router-dom';
import '../pages/CustomWorkspace.css';

const workspaces = {
    product: ['상품 커스텀', '저장된 디자인을 불러와 상품 옵션과 함께 제작 요청을 등록하세요.'],
    design: ['디자인 제작', '펜과 도형으로 도안을 만들어 굿즈에 적용하세요.'],
    'ai-design': ['AI 디자인 제작', '원하는 그림을 설명하고 AI 도안을 저장하세요.'],
};

export default function CustomWorkspaceHeader({page}) {
    const [title,description] = workspaces[page];
    return <>
        <header className="workspace-heading"><h1>{title}</h1><p>{description}</p></header>
        <nav aria-label="제작 화면" className="workspace-nav">{Object.entries(workspaces).map(([key,[label]])=>
            <NavLink end key={key} to={'/custom/'+key} viewTransition>{label}</NavLink>)}</nav>
    </>;
}
