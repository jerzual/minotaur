import { GearIcon, InfoIcon, Menu, PauseIcon } from '@minotaur/ui';
import { useGame } from '../../state';
import styles from './QuickMenu.module.css';

/** Radial menu in the top-left corner during a run. */
export function QuickMenu() {
	const pause = useGame((state) => state.pause);
	const openDialog = useGame((state) => state.openDialog);
	return (
		<Menu
			className={styles.menu}
			label="Game menu"
			arc={[0, 90]}
			radius={112}
			items={[
				{ label: 'Pause', icon: <PauseIcon />, onSelect: pause },
				{
					label: 'Options',
					icon: <GearIcon />,
					onSelect: () => openDialog('options'),
				},
				{
					label: 'Credits',
					icon: <InfoIcon />,
					onSelect: () => openDialog('credits'),
				},
			]}
		/>
	);
}
