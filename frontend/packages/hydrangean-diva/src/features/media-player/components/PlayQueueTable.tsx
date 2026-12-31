import { MenuPopover } from '@/features/media-player/components/MenuPopover';
import { commandBarHeight } from '@/features/media-player/helpers/commandBarHeight';
import { commandBarSpacerHeight } from '@/features/media-player/helpers/commandBarSpacerHeight';
import { headerHeight } from '@/features/media-player/helpers/headerHeight';
import { videoServiceIcons } from '@/features/media-player/helpers/videoServiceIcons';
import { useDockedPlayerPlacement } from '@/features/media-player/hooks/useDockedPlayerPlacement';
import type { IPlayQueueItemStore } from '@/features/media-player/interfaces/IPlayQueueItemStore';
import type { IPlayQueueStore } from '@/features/media-player/interfaces/IPlayQueueStore';
import { useNostalgicDiva } from '@aigamo/nostalgic-diva';
import {
	EuiButton,
	EuiButtonIcon,
	EuiCheckbox,
	EuiContextMenu,
	type EuiContextMenuItemIcon,
	type EuiContextMenuPanelDescriptor,
	type EuiContextMenuPanelItemDescriptor,
	EuiFlexGroup,
	EuiFlexItem,
	EuiHideFor,
	EuiIcon,
	EuiLink,
	EuiTable,
	EuiTableHeader,
	EuiTableHeaderCell,
	EuiTableHeaderCellCheckbox,
	EuiTableHeaderMobile,
	EuiTableRow,
	EuiTableRowCell,
	EuiTableRowCellCheckbox,
	useEuiTheme,
} from '@elastic/eui';
import {
	AddRegular,
	ArrowDownloadRegular,
	ArrowUploadRegular,
	DismissRegular,
	MoreHorizontalFilled,
	PlayRegular,
} from '@fluentui/react-icons';
import { observer } from 'mobx-react-lite';
import {
	type ReactElement,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { ReactSortable } from 'react-sortablejs';

interface PlayQueueTableHeaderProps {
	playQueue: IPlayQueueStore;
}

const PlayQueueTableHeader = observer(
	({ playQueue }: PlayQueueTableHeaderProps): ReactElement => {
		const { euiTheme } = useEuiTheme();

		return (
			<>
				<EuiTableHeaderMobile>
					<EuiFlexGroup
						responsive={false}
						justifyContent="spaceBetween"
						alignItems="baseline"
					>
						<EuiFlexItem grow={false}>
							<EuiCheckbox
								id="" // TODO
								checked={playQueue.allItemsSelected}
								onChange={(e): void => {
									if (e.target.checked) {
										playQueue.selectAll();
									} else {
										playQueue.unselectAll();
									}
								}}
							/>
						</EuiFlexItem>
					</EuiFlexGroup>
				</EuiTableHeaderMobile>

				<EuiTableHeader
					style={{
						position: 'sticky',
						top: `calc(${
							headerHeight +
							commandBarHeight +
							commandBarSpacerHeight
						}px + var(--dockedPlayerHeight, 0px))`,
						zIndex: 998,
						background: euiTheme.colors.backgroundBasePlain,
					}}
				>
					<EuiTableHeaderCellCheckbox>
						<EuiCheckbox
							id="" // TODO
							checked={playQueue.allItemsSelected}
							onChange={(e): void => {
								if (e.target.checked) {
									playQueue.selectAll();
								} else {
									playQueue.unselectAll();
								}
							}}
						/>
					</EuiTableHeaderCellCheckbox>
					<EuiTableHeaderCell width={24} />
					<EuiTableHeaderCell>Title{/* LOC */}</EuiTableHeaderCell>
					<EuiTableHeaderCell />
				</EuiTableHeader>
			</>
		);
	},
);

interface PlayQueueTableRowContextMenuProps {
	item: IPlayQueueItemStore;
	closePopover: () => void;
}

const PlayQueueTableRowContextMenu = observer(
	({
		item,
		closePopover,
	}: PlayQueueTableRowContextMenuProps): ReactElement => {
		// Has what the row has no room for.
		const isCompact = useDockedPlayerPlacement() === 'beside';
		const compactItemClassName = isCompact
			? undefined
			: 'eui-showFor--xs--flex';

		const createItem = useCallback(
			({
				name,
				icon,
				disabled,
				onClick,
				className,
			}: {
				name: string;
				icon: EuiContextMenuItemIcon;
				disabled?: boolean;
				onClick: (event: React.MouseEvent<Element, MouseEvent>) => void;
				className?: string;
			}): EuiContextMenuPanelItemDescriptor => ({
				name: name,
				icon: icon,
				disabled: disabled,
				onClick: async (e): Promise<void> => {
					closePopover();

					onClick(e);
				},
				className: className,
			}),
			[closePopover],
		);

		const panels = useMemo(
			(): EuiContextMenuPanelDescriptor[] => [
				{
					id: 0,
					items: [
						createItem({
							name: 'Play' /* LOC */,
							icon: <EuiIcon type={PlayRegular} />,
							onClick: item.play,
							className: compactItemClassName,
						}),
						createItem({
							name: 'Play first' /* LOC */,
							icon: <EuiIcon type="" />,
							onClick: item.playFirst,
						}),
						createItem({
							name: 'Play next' /* LOC */,
							icon: <EuiIcon type="" />,
							onClick: item.playNext,
						}),
						createItem({
							name: 'Add to play queue' /* LOC */,
							icon: <EuiIcon type={AddRegular} />,
							onClick: item.addToPlayQueue,
						}),
						{
							isSeparator: true,
						},
						createItem({
							name: 'Move to the top' /* LOC */,
							icon: <EuiIcon type={ArrowUploadRegular} />,
							onClick: item.moveToTop,
							disabled: !item.canMoveToTop,
						}),
						createItem({
							name: 'Move to the bottom' /* LOC */,
							icon: <EuiIcon type={ArrowDownloadRegular} />,
							onClick: item.moveToBottom,
							disabled: !item.canMoveToBottom,
						}),
						{
							isSeparator: true,
						},
						createItem({
							name: 'Remove' /* LOC */,
							icon: <EuiIcon type={DismissRegular} />,
							onClick: item.remove,
							className: compactItemClassName,
						}),
						createItem({
							name: 'Remove to the top' /* LOC */,
							icon: <EuiIcon type="" />,
							onClick: item.removeToTop,
							disabled: !item.canRemoveToTop,
						}),
						createItem({
							name: 'Remove others' /* LOC */,
							icon: <EuiIcon type="" />,
							onClick: item.removeOthers,
							disabled: !item.canRemoveOthers,
						}),
					],
				},
			],
			[createItem, item, compactItemClassName],
		);

		return <EuiContextMenu initialPanelId={0} panels={panels} />;
	},
);

interface PlayQueueTableRowPopoverProps {
	item: IPlayQueueItemStore;
}

const PlayQueueTableRowPopover = memo(
	({ item }: PlayQueueTableRowPopoverProps): ReactElement => {
		const [isOpen, setIsOpen] = useState(false);

		const togglePopover = useCallback(() => setIsOpen(!isOpen), [isOpen]);
		const closePopover = useCallback(() => setIsOpen(false), []);

		return (
			<MenuPopover
				title="More options" /* LOC */
				button={
					<EuiButtonIcon
						title="More options"
						aria-label="More options"
						iconType={MoreHorizontalFilled}
						size="s"
						color="text"
						onClick={togglePopover}
					/>
				}
				isOpen={isOpen}
				closePopover={closePopover}
				panelPaddingSize="none"
				anchorPosition="leftCenter"
			>
				<PlayQueueTableRowContextMenu
					item={item}
					closePopover={closePopover}
				/>
			</MenuPopover>
		);
	},
);

interface PlayQueueTableRowActionsCellProps {
	item: IPlayQueueItemStore;
}

const PlayQueueTableRowActionsCell = observer(
	({ item }: PlayQueueTableRowActionsCellProps): ReactElement => {
		const diva = useNostalgicDiva();
		// The video beside the page leaves no room for the buttons.
		const isCompact = useDockedPlayerPlacement() === 'beside';

		return (
			<EuiTableRowCell textOnly={false} hasActions align="right">
				<EuiHideFor sizes={isCompact ? 'all' : ['xs']}>
					<EuiButton
						iconType={PlayRegular}
						size="s"
						onClick={async (): Promise<void> => {
							if (item.isCurrent) {
								await diva.setCurrentTime(0);
							} else {
								await item.play();
							}
						}}
					>
						Play{/* LOC */}
					</EuiButton>
					<EuiButton
						iconType={DismissRegular}
						size="s"
						onClick={item.remove}
					>
						Remove{/* LOC */}
					</EuiButton>
				</EuiHideFor>
				<PlayQueueTableRowPopover item={item} />
			</EuiTableRowCell>
		);
	},
);

interface PlayQueueTableRowProps {
	playQueue: IPlayQueueStore;
	item: IPlayQueueItemStore;
}

const PlayQueueTableRow = observer(
	({ playQueue, item }: PlayQueueTableRowProps): ReactElement => {
		// EuiTableRow does not forward a ref, so we anchor to a native element
		// inside the row and walk up to the <tr> when scrolling into view.
		const iconRef = useRef<HTMLImageElement>(null);

		const { isCurrent } = item;
		useEffect(() => {
			if (isCurrent) {
				// Centering keeps the row clear of the fixed header and bottom
				// bar without depending on their exact heights.
				iconRef.current?.closest('tr')?.scrollIntoView({
					behavior: 'smooth',
					block: 'center',
				});
			}
		}, [isCurrent]);

		return (
			<EuiTableRow
				isSelected={item.isCurrent}
				hasSelection
				hasActions
				style={{
					// Centers the row in what the docked video leaves.
					scrollMarginBlockStart: 'var(--dockedPlayerHeight, 0px)',
				}}
			>
				<EuiTableRowCellCheckbox>
					<EuiCheckbox
						id={item.id.toString() /* TODO */}
						checked={item.isSelected}
						onChange={(e): void =>
							playQueue.toggleItemSelected(
								item,
								e.nativeEvent instanceof MouseEvent &&
									e.nativeEvent.shiftKey,
							)
						}
					/>
				</EuiTableRowCellCheckbox>
				<EuiTableRowCell textOnly={false}>
					<img
						ref={iconRef}
						src={videoServiceIcons.get(item.type)}
						width={16}
						height={16}
						alt={item.type /* TODO */}
					/>
				</EuiTableRowCell>
				<EuiTableRowCell
					mobileOptions={{
						header: false,
						enlarge: true,
						width: '100%',
					}}
				>
					<EuiLink href={item.url} target="_blank" external>
						{item.title}
					</EuiLink>
				</EuiTableRowCell>
				<PlayQueueTableRowActionsCell item={item} />
			</EuiTableRow>
		);
	},
);

interface PlayQueueTableBodyProps {
	playQueue: IPlayQueueStore;
}

const PlayQueueTableBody = observer(
	({ playQueue }: PlayQueueTableBodyProps): ReactElement => {
		return (
			<ReactSortable
				tag="tbody"
				list={playQueue.items}
				setList={(items): void => playQueue.setItems(items)}
			>
				{playQueue.items.map((item) => (
					<PlayQueueTableRow
						key={item.id}
						playQueue={playQueue}
						item={item}
					/>
				))}
			</ReactSortable>
		);
	},
);

interface PlayQueueTableProps {
	playQueue: IPlayQueueStore;
}

export const PlayQueueTable = observer(
	({ playQueue }: PlayQueueTableProps): ReactElement => {
		return (
			<EuiTable>
				<PlayQueueTableHeader playQueue={playQueue} />
				<PlayQueueTableBody playQueue={playQueue} />
			</EuiTable>
		);
	},
);
