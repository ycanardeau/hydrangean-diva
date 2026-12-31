import { usePlayQueue } from '@/features/media-player/contexts/PlayQueueContext';
import { usePlayer } from '@/features/media-player/contexts/PlayerContext';
import {
	useIsLandscapePhone,
	useIsPhone,
} from '@/features/media-player/hooks/useIsPhone';

export type DockedPlayerPlacement =
	'above' | 'beside' | 'hiddenAbove' | 'hiddenBeside';

/** Where the video is on phones, where it would cover the page otherwise. */
export function useDockedPlayerPlacement(): DockedPlayerPlacement | undefined {
	const player = usePlayer();
	const playQueue = usePlayQueue();
	const isPhone = useIsPhone();
	const isLandscapePhone = useIsLandscapePhone();

	if (!isPhone || playQueue.isEmpty) {
		return undefined;
	}

	if (player.isVideoHidden) {
		return isLandscapePhone ? 'hiddenBeside' : 'hiddenAbove';
	}

	return isLandscapePhone ? 'beside' : 'above';
}
