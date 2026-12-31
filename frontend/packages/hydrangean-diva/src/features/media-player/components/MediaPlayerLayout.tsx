import { usePlayQueue } from '@/features/media-player/contexts/PlayQueueContext';
import { bottomBarHeight } from '@/features/media-player/helpers/bottomBarHeight';
import {
	dockedPlayerHeight,
	dockedPlayerWidth,
	videoToggleSize,
} from '@/features/media-player/helpers/dockedPlayerSize';
import { miniPlayerSize } from '@/features/media-player/helpers/miniPlayerSize';
import { useDockedPlayerPlacement } from '@/features/media-player/hooks/useDockedPlayerPlacement';
import { EuiPageTemplate, EuiSpacer } from '@elastic/eui';
import { observer } from 'mobx-react-lite';
import { type ReactElement, type ReactNode } from 'react';

interface MediaPlayerLayoutProps {
	children?: ReactNode;
}

export const MediaPlayerLayout = observer(
	({ children }: MediaPlayerLayoutProps): ReactElement => {
		const playQueue = usePlayQueue();
		const placement = useDockedPlayerPlacement();
		const heightAbove =
			placement === 'above'
				? dockedPlayerHeight
				: placement === 'hiddenAbove'
					? videoToggleSize
					: undefined;
		const widthBeside =
			placement === 'beside'
				? dockedPlayerWidth
				: placement === 'hiddenBeside'
					? videoToggleSize
					: undefined;

		return (
			<EuiPageTemplate
				panelled
				css={
					heightAbove !== undefined
						? // For what sticks to the top of the page.
							{ '--dockedPlayerHeight': heightAbove }
						: widthBeside !== undefined
							? { paddingInlineEnd: widthBeside }
							: undefined
				}
				style={{
					minBlockSize: `max(460px, 100vh - ${bottomBarHeight}px)`,
				}}
			>
				{heightAbove !== undefined && (
					<div css={{ blockSize: heightAbove, flexShrink: 0 }} />
				)}

				{children}

				{!playQueue.isEmpty && placement === undefined && (
					<EuiSpacer style={{ blockSize: miniPlayerSize.height }} />
				)}
			</EuiPageTemplate>
		);
	},
);
