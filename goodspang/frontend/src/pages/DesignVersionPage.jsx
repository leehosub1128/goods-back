import { useQuery } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getDesignDocument } from '../api/designApi';
import { selectVersion } from '../utils/designVersions';
import { vectorSource } from '../utils/vectorDesign';
import VersionBrowser from '../components/design-custom/VersionBrowser';

export default function DesignVersionPage() {
    const { designId } = useParams();
    const [params, setParams] = useSearchParams();
    const query = useQuery({ queryKey: ['design-document', designId], queryFn: () => getDesignDocument(designId) });
    const version = selectVersion(query.data?.data, params.get('version'));
    if (query.isLoading) return <div className="page">디자인을 불러오는 중입니다.</div>;
    if (query.isError || !version) return <div className="page" role="alert">디자인 버전을 불러오지 못했습니다.</div>;
    const selection = `designId=${encodeURIComponent(designId)}&version=${version.versionNo}`;
    return <section className="page"><h1>{version.designName || '디자인'} · v{version.versionNo}</h1>
        <p>{version.variantName || '기본 변형'} · 최신 버전 v{query.data.data.latestVersionNo}</p>
        <img src={version.previewImageUrl || version.thumbnailUrl} alt="선택한 버전 미리보기" style={{ maxWidth: '100%', maxHeight: '60vh', objectFit: 'contain' }} />
        <VersionBrowser versions={query.data.data.versions} onSelect={(number) => setParams({ version: String(number) })} />
        <Link to={`/custom/product?${selection}`}>이 버전을 상품에 적용</Link>
        {(vectorSource(version) || version.canvasJson) && <Link to={`/custom/design?${selection}`}>이 버전에서 편집 계속하기</Link>}
    </section>;
}
