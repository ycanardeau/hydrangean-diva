import { PlayQueueSection } from '@/features/media-player/components/PlayQueueSection';
import { usePlayQueue } from '@/features/media-player/contexts/PlayQueueContext';
import { useDockedPlayerPlacement } from '@/features/media-player/hooks/useDockedPlayerPlacement';
import { AppPageTemplateHeader } from '@/shared/components/AppPageTemplateHeader';
import { EuiScreenReaderOnly } from '@elastic/eui';
import { observer } from 'mobx-react-lite';
import type { ReactElement } from 'react';

export const PlayQueuePage = observer((): ReactElement => {
	const playQueue = usePlayQueue();
	const placement = useDockedPlayerPlacement();

	return (
		<>
			{placement === 'above' || placement === 'beside' ? (
				// Leaves the room to the queue, as the video is already here.
				<EuiScreenReaderOnly>
					<h1>Play queue{/* LOC */}</h1>
				</EuiScreenReaderOnly>
			) : (
				<AppPageTemplateHeader
					pageTitle="Play queue" /* LOC */
					rightSideItems={[]}
				/>
			)}

			<PlayQueueSection playQueue={playQueue} />
		</>
	);
});
