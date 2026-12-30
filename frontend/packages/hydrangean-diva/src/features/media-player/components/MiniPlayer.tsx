import { useMiniPlayer } from '@/features/media-player/contexts/MiniPlayerContext';
import { useSettings } from '@/features/media-player/contexts/SettingsContext';
import { bottomBarHeight } from '@/features/media-player/helpers/bottomBarHeight';
import { miniPlayerSize } from '@/features/media-player/helpers/miniPlayerSize';
import { NostalgicDiva, type PlayerOptions } from '@aigamo/nostalgic-diva';
import {
	EuiButtonEmpty,
	EuiFlexGroup,
	EuiFlexItem,
	EuiPanel,
	EuiText,
} from '@elastic/eui';
import { observer } from 'mobx-react-lite';
import { type ReactElement, useMemo } from 'react';

interface PlaybackFailedPanelProps {
	url: string;
	onRetry: () => void;
}

const PlaybackFailedPanel = ({
	url,
	onRetry,
}: PlaybackFailedPanelProps): ReactElement => {
	return (
		<EuiPanel
			role="alert"
			paddingSize="s"
			borderRadius="none"
			hasShadow={false}
			grow={false}
		>
			<EuiFlexGroup alignItems="center" gutterSize="s" responsive={false}>
				<EuiFlexItem>
					<EuiText size="s">
						This video couldn't be played.{/* LOC */}
					</EuiText>
				</EuiFlexItem>

				<EuiFlexItem grow={false}>
					<EuiButtonEmpty size="s" onClick={onRetry}>
						Retry{/* LOC */}
					</EuiButtonEmpty>
				</EuiFlexItem>

				<EuiFlexItem grow={false}>
					<EuiButtonEmpty size="s" href={url} target="_blank">
						Open on YouTube{/* LOC */}
					</EuiButtonEmpty>
				</EuiFlexItem>
			</EuiFlexGroup>
		</EuiPanel>
	);
};

export const MiniPlayer = observer((): ReactElement => {
	const miniPlayer = useMiniPlayer();
	const settings = useSettings();

	const options = useMemo(
		(): PlayerOptions => ({
			onLoaded: miniPlayer.onLoaded,
			onPlay: miniPlayer.onPlay,
			onPause: miniPlayer.onPause,
			onEnded: miniPlayer.onEnded,
			onTimeUpdate: miniPlayer.onTimeUpdate,
			onPlaybackFailed: miniPlayer.onPlaybackFailed,
		}),
		[miniPlayer],
	);

	return (
		<div
			css={{
				position: 'fixed',
				right: 0,
				bottom: bottomBarHeight,
				width: miniPlayerSize.width,
				zIndex: 998,
				backgroundColor: 'rgb(39, 39, 39)',
				display: 'flex',
				flexDirection: 'column',
			}}
		>
			{/* Above the player, since the player may be asking to sign in. */}
			{miniPlayer.currentItem && miniPlayer.playbackFailed && (
				<PlaybackFailedPanel
					url={miniPlayer.currentItem.url}
					onRetry={miniPlayer.retry}
				/>
			)}

			<div
				css={{
					height: miniPlayerSize.height,
					backgroundColor: 'black',
				}}
			>
				{miniPlayer.currentItem && (
					<NostalgicDiva
						src={miniPlayer.currentItem.url}
						options={options}
						onControllerChange={miniPlayer.onControllerChange}
						youTubeHost={
							settings.youTubeCookiesEnabled
								? 'https://www.youtube.com'
								: 'https://www.youtube-nocookie.com'
						}
					/>
				)}
			</div>
		</div>
	);
});
