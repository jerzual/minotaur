import { Button, Dialog, Slider, Switch } from '@minotaur/ui';
import { useGame } from '../../state';
import { KeyBindings } from './KeyBindings';
import styles from './OptionsDialog.module.css';

/** Settings, saved as they change. Opened from the title screen, the pause dialog or the quick menu. */
export function OptionsDialog() {
	const open = useGame((state) => state.dialogs.includes('options'));
	const settings = useGame((state) => state.settings);
	const updateSettings = useGame((state) => state.updateSettings);
	const resetSettings = useGame((state) => state.resetSettings);
	const closeDialog = useGame((state) => state.closeDialog);
	const volume = Math.round(settings.volume * 100);

	return (
		<Dialog
			open={open}
			onClose={closeDialog}
			title="Options"
			actions={
				<>
					<Button onClick={closeDialog}>Done</Button>
					<Button onClick={resetSettings}>Reset to defaults</Button>
				</>
			}
		>
			<div className={styles.options}>
				<Switch
					checked={settings.reducedMotion}
					onChange={(event) =>
						updateSettings({ reducedMotion: event.target.checked })
					}
				>
					Reduce motion
				</Switch>
				<Switch
					checked={settings.boil}
					onChange={(event) => updateSettings({ boil: event.target.checked })}
				>
					Line boil
				</Switch>
				<Slider
					min={0}
					max={100}
					value={volume}
					aria-valuetext={`${volume}%`}
					onChange={(event) =>
						updateSettings({ volume: Number(event.target.value) / 100 })
					}
				>
					Volume: {volume}%
				</Slider>
				<section aria-labelledby="options-keys">
					<h3 id="options-keys" className={styles.heading}>
						Keys
					</h3>
					<KeyBindings />
				</section>
				<p className={styles.note}>
					Volume and keys are saved now and take effect once the game has sound
					and controls.
				</p>
			</div>
		</Dialog>
	);
}
