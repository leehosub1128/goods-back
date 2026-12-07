import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import CustomWorkspaceHeader from './CustomWorkspaceHeader';

test.each([['product','상품 커스텀'],['design','디자인 제작'],['ai-design','AI 디자인 제작']])(
    '%s presents the shared navigation with only the current workspace selected', (page,title)=>{
        render(<MemoryRouter initialEntries={['/custom/'+page+'?version=1']}><CustomWorkspaceHeader page={page}/></MemoryRouter>);
        expect(screen.getByRole('heading',{level:1,name:title})).toBeVisible();
        const links=within(screen.getByRole('navigation',{name:'제작 화면'})).getAllByRole('link');
        expect(links.map(link=>link.getAttribute('href'))).toEqual(['/custom/product','/custom/design','/custom/ai-design']);
        expect(links.filter(link=>link.getAttribute('aria-current')==='page').map(link=>link.textContent)).toEqual([title]);
    });
