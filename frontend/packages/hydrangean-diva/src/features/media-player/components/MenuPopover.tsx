import { useIsPhone } from '@/features/media-player/hooks/useIsPhone';
import {
	EuiFocusTrap,
	EuiPopover,
	type EuiPopoverProps,
	EuiPortal,
	useEuiTheme,
} from '@elastic/eui';
import type { ReactElement, ReactNode } from 'react';

interface BottomSheetProps {
	title: string;
	hasPadding: boolean;
	onClose: () => void;
	children?: ReactNode;
}

const BottomSheet = ({
	title,
	hasPadding,
	onClose,
	children,
}: BottomSheetProps): ReactElement => {
	const { euiTheme } = useEuiTheme();

	return (
		<EuiPortal>
			<div
				onClick={onClose}
				css={{
					position: 'fixed',
					inset: 0,
					zIndex: 6000,
					backgroundColor: 'rgb(0 0 0 / 50%)',
				}}
			/>
			<div
				role="dialog"
				aria-modal
				aria-label={title}
				onKeyDown={(e): void => {
					if (e.key === 'Escape') {
						e.stopPropagation();
						onClose();
					}
				}}
				css={{
					position: 'fixed',
					zIndex: 6001,
					insetBlockEnd: 0,
					insetInline: 0,
					marginInline: 'auto',
					maxInlineSize: 480,
					maxBlockSize: '80vh',
					overflowY: 'auto',
					overscrollBehavior: 'contain',
					padding: hasPadding ? euiTheme.size.l : euiTheme.size.s,
					paddingBlockEnd: `calc(${euiTheme.size.l} + env(safe-area-inset-bottom, 0px))`,
					borderStartStartRadius: 16,
					borderStartEndRadius: 16,
					backgroundColor: euiTheme.colors.backgroundBasePlain,
					'& .euiContextMenu, & .euiContextMenuPanel': {
						inlineSize: '100% !important',
						maxInlineSize: 'none !important',
					},
					'& .euiContextMenuItem, & .euiContextMenuPanel__title': {
						minBlockSize: 52,
						fontSize: euiTheme.size.base,
					},
				}}
			>
				<EuiFocusTrap>{children}</EuiFocusTrap>
			</div>
		</EuiPortal>
	);
};

interface MenuPopoverProps extends Pick<
	EuiPopoverProps,
	'anchorPosition' | 'panelPaddingSize'
> {
	button: NonNullable<ReactNode>;
	title: string;
	isOpen: boolean;
	closePopover: () => void;
	children?: ReactNode;
}

/** A popover, or a sheet at the bottom on phones, where a popover can end up wider than the screen. */
export const MenuPopover = ({
	button,
	title,
	isOpen,
	closePopover,
	panelPaddingSize,
	children,
	...props
}: MenuPopoverProps): ReactElement => {
	const isPhone = useIsPhone();

	if (isPhone) {
		return (
			<>
				{button}
				{isOpen && (
					<BottomSheet
						title={title}
						hasPadding={panelPaddingSize !== 'none'}
						onClose={closePopover}
					>
						{children}
					</BottomSheet>
				)}
			</>
		);
	}

	return (
		<EuiPopover
			{...props}
			button={button}
			isOpen={isOpen}
			closePopover={closePopover}
			panelPaddingSize={panelPaddingSize}
		>
			{children}
		</EuiPopover>
	);
};
