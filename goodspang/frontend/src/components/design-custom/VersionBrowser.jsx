import { groupVariants } from '../../utils/designVersions';
import { Layers2, Plus } from 'lucide-react';
import './VersionBrowser.css';

export default function VersionBrowser({ versions, onSelect }) {
    if (!versions?.length) return null;
    return <details className="version-browser"><summary>
        <Layers2 size={15} aria-hidden="true"/>
        <span>변형 · 버전 보기</span><span className="version-browser-count">{versions.length}</span>
        <Plus className="version-browser-toggle" size={16} aria-hidden="true"/>
    </summary>
        {groupVariants(versions).map((group) => <section key={group.name}>
            <h4>{group.name}</h4>
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
                {group.versions.map((version, index) => <button type="button" key={version.versionNo}
                    onClick={() => onSelect(version.versionNo)} aria-label={group.name + ' 버전 ' + version.versionNo + ' 불러오기'}>
                    {(version.thumbnailUrl || version.previewImageUrl) && <img
                        src={version.thumbnailUrl || version.previewImageUrl} alt="" style={{ width: 96, height: 72, objectFit: 'contain' }} />}
                    <span>v{version.versionNo}{index === 0 ? ' · 최신' : ''}</span>
                </button>)}
            </div>
        </section>)}
    </details>;
}
