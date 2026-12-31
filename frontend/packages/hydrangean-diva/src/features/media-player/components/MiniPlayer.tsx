import { useMiniPlayer } from '@/features/media-player/contexts/MiniPlayerContext';
import { bottomBarHeight } from '@/features/media-player/helpers/bottomBarHeight';
import {
	dockedPlayerBesideHeight,
	dockedPlayerHeight,
	dockedPlayerWidth,
	videoToggleSize,
} from '@/features/media-player/helpers/dockedPlayerSize';
import { miniPlayerSize } from '@/features/media-player/helpers/miniPlayerSize';
import {
	type DockedPlayerPlacement,
	useDockedPlayerPlacement,
} from '@/features/media-player/hooks/useDockedPlayerPlacement';
import { NostalgicDiva, type PlayerOptions } from '@aigamo/nostalgic-diva';
import { EuiButtonIcon, type IconType, useEuiTheme } from '@elastic/eui';
import {
	ChevronDownRegular,
	ChevronLeftRegular,
	ChevronRightRegular,
	ChevronUpRegular,
} from '@fluentui/react-icons';
import { observer } from 'mobx-react-lite';
import { type ReactElement, useMemo } from 'react';

const getPlacementCss = (
	placement: DockedPlayerPlacement | undefined,
): object => {
	const top = 'var(--euiFixedHeadersOffset, 0px)';

	switch (placement) {
		case 'above':
			return { top: top, width: '100%', height: dockedPlayerHeight };

		case 'beside':
			return {
				top: top,
				width: dockedPlayerWidth,
				height: dockedPlayerBesideHeight,
				flexDirection: 'row-reverse',
			};

		case 'hiddenAbove':
			return { top: top, width: '100%', height: videoToggleSize };

		case 'hiddenBeside':
			return {
				top: top,
				width: videoToggleSize,
				height: dockedPlayerBesideHeight,
			};

		case undefined:
			return {
				bottom: bottomBarHeight,
				width: miniPlayerSize.width,
				height: miniPlayerSize.height,
			};
	}
};

// Points to where the video goes.
const toggleIcons: Record<DockedPlayerPlacement, IconType> = {
	above: ChevronUpRegular,
	beside: ChevronRightRegular,
	hiddenAbove: ChevronDownRegular,
	hiddenBeside: ChevronLeftRegular,
};

export const MiniPlayer = observer((): ReactElement => {
	const miniPlayer = useMiniPlayer();
	const placement = useDockedPlayerPlacement();
	const isHidden =
		placement === 'hiddenAbove' || placement === 'hiddenBeside';
	const isBeside = placement === 'beside' || placement === 'hiddenBeside';
	const { euiTheme } = useEuiTheme();

	const options = useMemo(
		(): PlayerOptions => ({
			onLoaded: miniPlayer.onLoaded,
			onPlay: miniPlayer.onPlay,
			onPause: miniPlayer.onPause,
			onEnded: miniPlayer.onEnded,
			onTimeUpdate: miniPlayer.onTimeUpdate,
		}),
		[miniPlayer],
	);

	return (
		<div
			css={{
				position: 'fixed',
				right: 0,
				zIndex: 998,
				backgroundColor: 'rgb(39, 39, 39)',
				display: 'flex',
				flexDirection: 'column',
				...getPlacementCss(placement),
			}}
		>
			<div
				css={{
					flexGrow: 1,
					backgroundColor: 'black',
					// Stays in the page, so that it doesn't load again.
					...(isHidden && {
						position: 'absolute',
						insetInlineEnd: 0,
						inlineSize: miniPlayerSize.width,
						blockSize: miniPlayerSize.height,
						visibility: 'hidden',
					}),
				}}
			>
				{miniPlayer.currentItem && (
					<NostalgicDiva
						src={miniPlayer.currentItem.url}
						options={options}
						onControllerChange={miniPlayer.onControllerChange}
					/>
				)}
			</div>

			{placement !== undefined && (
				<EuiButtonIcon
					title={isHidden ? 'Show video' : 'Hide video' /* LOC */}
					aria-label={
						isHidden ? 'Show video' : 'Hide video' /* LOC */
					}
					iconType={toggleIcons[placement]}
					color="text"
					onClick={
						isHidden ? miniPlayer.showVideo : miniPlayer.hideVideo
					}
					css={{
						flexShrink: 0,
						inlineSize: isBeside ? videoToggleSize : '100%',
						blockSize: isBeside ? '100%' : videoToggleSize,
						borderRadius: 0,
						backgroundColor: euiTheme.colors.backgroundBaseSubdued,
					}}
				/>
			)}
		</div>
	);
});
