import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    updateDesignerAccentColor,
    updateDesignerBannerPosition,
    updateDesignerBio,
    updateDesignerSectionVisibility,
    uploadDesignerBanner,
} from '../../api/memberApi';
import { resolveImageUrl } from '../../api/designApi';

const BANNER_POSITIONS = ['0% 0%', '50% 0%', '100% 0%', '0% 50%', '50% 50%', '100% 50%', '0% 100%', '50% 100%', '100% 100%'];
const ACCENT_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#64748b'];
const imageUrl = resolveImageUrl;

export default function DesignerStoreSettings({ member }) {
    const queryClient = useQueryClient();
    const [bio, setBio] = useState(member.designerBio || '');
    const [accentColor, setAccentColor] = useState(ACCENT_COLORS.includes(member.designerAccentColor) ? member.designerAccentColor : '#8b5cf6');
    const [bannerPosition, setBannerPosition] = useState(member.designerBannerPosition || '50% 50%');
    const [showProducts, setShowProducts] = useState(member.designerShowProductsSection !== false);
    const [showDesigns, setShowDesigns] = useState(member.designerShowDesignsSection !== false);
    const [bannerFile, setBannerFile] = useState(null);
    const [message, setMessage] = useState('');
    const mutation = useMutation({
        mutationFn: async () => {
            const updates = [
                ['소개글', () => updateDesignerBio(member.memberId, bio.trim())],
                ['포인트 컬러', () => updateDesignerAccentColor(member.memberId, accentColor)],
                ['배너 위치', () => updateDesignerBannerPosition(member.memberId, bannerPosition)],
                ['섹션 공개', () => updateDesignerSectionVisibility(member.memberId, showProducts, showDesigns)],
                ...(bannerFile ? [['배너 이미지', () => uploadDesignerBanner(member.memberId, bannerFile)]] : []),
            ];
            const failures = [];
            let bannerSaved = false;
            for (const [label, update] of updates) {
                try {
                    await update();
                    if (label === '배너 이미지') bannerSaved = true;
                } catch {
                    failures.push(label);
                }
            }
            return { failures, bannerSaved };
        },
        onSuccess: async ({ failures, bannerSaved }) => {
            if (bannerSaved) setBannerFile(null);
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['my-info'] }),
                queryClient.invalidateQueries({ queryKey: ['designer', String(member.memberId)] }),
                queryClient.invalidateQueries({ queryKey: ['designers'] }),
            ]);
            setMessage(failures.length
                ? `${failures.join(', ')} 저장에 실패했습니다. 다른 항목은 저장됐을 수 있습니다. 다시 시도해 주세요.`
                : '스토어 설정을 저장했습니다.');
        },
        onError: (error) => setMessage(error?.customMessage || '스토어 설정 저장에 실패했습니다.'),
    });

    return (
        <section className="mypage-section designer-store-settings">
            <div className="section-head"><h2>디자이너 스토어 꾸미기</h2></div>
            <p>공개 디자이너 페이지에 표시할 배너와 소개, 섹션을 설정합니다.</p>
            <div className="designer-store-preview" style={{ '--designer-accent': accentColor }}>
                {imageUrl(member.designerBannerImageUrl) && (
                    <img src={imageUrl(member.designerBannerImageUrl)} alt="현재 스토어 배너" style={{ objectPosition: bannerPosition }} />
                )}
                <strong>{member.nickname || '내 디자이너 스토어'}</strong>
                <p>{bio || '소개글을 작성하면 여기에 미리 보여요.'}</p>
            </div>
            <div className="designer-store-settings-grid">
                <label>스토어 배너<input type="file" accept="image/*" onChange={(event) => setBannerFile(event.target.files?.[0] || null)} /></label>
                <label>배너 초점 위치<select value={bannerPosition} onChange={(event) => setBannerPosition(event.target.value)}>{BANNER_POSITIONS.map((position) => <option key={position} value={position}>{position}</option>)}</select></label>
                <label>포인트 컬러<select value={accentColor} onChange={(event) => setAccentColor(event.target.value)}>{ACCENT_COLORS.map((color) => <option key={color} value={color}>{color}</option>)}</select></label>
                <label className="designer-store-bio">스토어 소개<textarea maxLength={500} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="작업 스타일과 소개를 적어주세요." /><small>{bio.length}/500</small></label>
                <label className="designer-store-toggle"><input type="checkbox" checked={showProducts} onChange={(event) => setShowProducts(event.target.checked)} /> 상품 섹션 공개</label>
                <label className="designer-store-toggle"><input type="checkbox" checked={showDesigns} onChange={(event) => setShowDesigns(event.target.checked)} /> 디자인 섹션 공개</label>
            </div>
            <div className="designer-store-settings-footer">
                {message && <span role="status">{message}</span>}
                <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? '저장 중…' : '스토어 설정 저장'}</button>
            </div>
        </section>
    );
}
