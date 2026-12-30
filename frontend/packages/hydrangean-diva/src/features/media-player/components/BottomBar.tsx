import { BottomBarCenterControls } from '@/features/media-player/components/BottomBarCenterControls';
import { BottomBarLeftControls } from '@/features/media-player/components/BottomBarLeftControls';
import { BottomBarRightControls } from '@/features/media-player/components/BottomBarRightControls';
import { SeekBar } from '@/features/media-player/components/SeekBar';
import { useIsPhone } from '@/features/media-player/hooks/useIsPhone';
import { EuiBottomBar, EuiFlexGroup, EuiFlexItem } from '@elastic/eui';
import { observer } from 'mobx-react-lite';
import { type MouseEventHandler, type ReactElement } from 'react';

interface BottomBarProps {
	onClickPlayQueueButton?: MouseEventHandler<HTMLButtonElement>;
}

export const BottomBar = observer(
	({ onClickPlayQueueButton }: BottomBarProps): ReactElement => {
		const isPhone = useIsPhone();

		const thirdCss = { width: 'calc(100% / 3)' };
		// On phones, the title only gets what the buttons leave.
		const titleCss = isPhone
			? { flex: '1 1 0', minInlineSize: 0, overflow: 'hidden' }
			: thirdCss;
		const controlsCss = isPhone ? { flex: '0 0 auto' } : thirdCss;

		return (
			<EuiBottomBar paddingSize="s">
				<EuiFlexGroup direction="column" gutterSize="none">
					<EuiFlexItem>
						<SeekBar />
					</EuiFlexItem>
					<EuiFlexItem>
						<EuiFlexGroup
							responsive={false}
							gutterSize={isPhone ? 's' : 'l'}
							justifyContent="flexEnd"
						>
							<EuiFlexItem css={titleCss}>
								<BottomBarLeftControls />
							</EuiFlexItem>
							<EuiFlexItem css={controlsCss}>
								<BottomBarCenterControls />
							</EuiFlexItem>
							<EuiFlexItem css={controlsCss}>
								<BottomBarRightControls
									onClickPlayQueueButton={
										onClickPlayQueueButton
									}
								/>
							</EuiFlexItem>
						</EuiFlexGroup>
					</EuiFlexItem>
				</EuiFlexGroup>
			</EuiBottomBar>
		);
	},
);
