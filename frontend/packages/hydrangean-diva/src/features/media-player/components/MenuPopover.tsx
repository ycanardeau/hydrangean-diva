import { bottomBarHeight } from '@/features/media-player/helpers/bottomBarHeight';
import { useIsPhone } from '@/features/media-player/hooks/useIsPhone';
import {
	EuiFocusTrap,
	EuiPopover,
	type EuiPopoverProps,
	EuiPortal,
	useEuiTheme,
} from '@elastic/eui';
import type { ReactElement, ReactNode } from 'react';

type SheetSide = 'top' | 'bottom';

const headersOffset = 'var(--euiFixedHeadersOffset, 0px)';

interface SheetProps {
	side: SheetSide;
	title: string;
	hasPadding: boolean;
	onClose: () => void;
	children?: ReactNode;
}

const Sheet = ({
	side,
	title,
	hasPadding,
	onClose,
	children,
}: SheetProps): ReactElement => {
	const { euiTheme } = useEuiTheme();

	return (
		<EuiPortal>
			<div
				onClick={onClose}
				css={{
					position: 'fixed',
					inset: 0,
					zIndex: 6000,
					// Leaves the bar that the sheet comes from as it is. A tap on it
					// closes the sheet, as does one anywhere else outside.
					background:
						side === 'top'
							? `linear-gradient(transparent ${headersOffset}, rgb(0 0 0 / 50%) ${headersOffset})`
							: `linear-gradient(to top, transparent ${bottomBarHeight}px, rgb(0 0 0 / 50%) ${bottomBarHeight}px)`,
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
					insetInline: 0,
					overflowY: 'auto',
					overscrollBehavior: 'contain',
					padding: hasPadding ? euiTheme.size.l : euiTheme.size.s,
					...(side === 'top'
						? {
								insetBlockStart: headersOffset,
								maxBlockSize: `calc(100dvh - ${headersOffset})`,
								borderEndStartRadius: 16,
								borderEndEndRadius: 16,
							}
						: {
								insetBlockEnd: bottomBarHeight,
								marginInline: 'auto',
								maxInlineSize: 480,
								maxBlockSize: `calc(100dvh - ${headersOffset} - ${bottomBarHeight}px)`,
								borderStartStartRadius: 16,
								borderStartEndRadius: 16,
							}),
					backgroundColor: euiTheme.colors.backgroundBasePlain,
					'& .euiContextMenu, & .euiContextMenuPanel': {
						inlineSize: '100% !important',
						maxInlineSize: 'none !important',
					},
					'& .euiContextMenuItem, & .euiContextMenuPanel__title': {
						minBlockSize: 52,
						fontSize: euiTheme.size.base,
					},
					'& .euiListGroupItem__button': { minBlockSize: 44 },
				}}
			>
				<EuiFocusTrap>{children}</EuiFocusTrap>
			</div>
		</EuiPortal>
	);
};

interface MenuPopoverProps extends Pick<
	EuiPopoverProps,
	'anchorPosition' | 'buffer' | 'panelPaddingSize'
> {
	button: NonNullable<ReactNode>;
	title: string;
	/** Where the sheet comes from on phones, which is best the side the button is on. */
	sheetSide?: SheetSide;
	isOpen: boolean;
	closePopover: () => void;
	children?: ReactNode;
}

/** A popover, or a sheet on phones, where a popover can end up wider than the screen. */
export const MenuPopover = ({
	button,
	title,
	sheetSide = 'bottom',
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
					<Sheet
						side={sheetSide}
						title={title}
						hasPadding={panelPaddingSize !== 'none'}
						onClose={closePopover}
					>
						{children}
					</Sheet>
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
