import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import DesignSnapshotSummary from './DesignSnapshotSummary.jsx';

describe('DesignSnapshotSummary', () => {
    test('shows the submitted variant and layer placement from a fixed snapshot', () => {
        render(<DesignSnapshotSummary designVersionNo={2} designSnapshotJson={JSON.stringify({
            catalogId: 'short-sleeve',
            variantSelections: { size: 'xl', placement: 'front-center' },
            layers: [{ x: 0.2, y: -0.1, scale: 1.25, rotation: 15 }],
        })} />);

        expect(screen.getByText('신청 시안 v2 · 레이어 1개')).toBeInTheDocument();
        expect(screen.getByText('사이즈: XL')).toBeInTheDocument();
        expect(screen.getByText('인쇄 위치: 앞면 중앙')).toBeInTheDocument();
        expect(screen.getByText(/가로 20%, 세로 -10%/)).toBeInTheDocument();
    });

    test('keeps legacy applications readable without a snapshot', () => {
        render(<DesignSnapshotSummary designVersionNo={1} designSnapshotJson="invalid" />);
        expect(screen.getByText('신청 디자인 버전: v1')).toBeInTheDocument();
    });
});
