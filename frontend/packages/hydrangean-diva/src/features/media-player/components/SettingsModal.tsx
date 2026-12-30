import {
	EuiButton,
	EuiButtonEmpty,
	EuiFieldPassword,
	EuiForm,
	EuiFormRow,
	EuiLink,
	EuiModal,
	EuiModalBody,
	EuiModalFooter,
	EuiModalHeader,
	EuiModalHeaderTitle,
	EuiSwitch,
	useGeneratedHtmlId,
} from '@elastic/eui';
import EasyModal, { type InnerModalProps } from 'ez-modal-react';
import { type ReactElement, useState } from 'react';

export interface SettingsModalResult {
	youTubeApiKey: string;
	youTubeCookiesEnabled: boolean;
}

type SettingsModalProps = InnerModalProps<SettingsModalResult> & {
	youTubeApiKey: string;
	// Omit this if the host app lets the user change it elsewhere.
	youTubeCookiesEnabled?: boolean;
};

export const SettingsModal = EasyModal.create(
	({
		remove,
		resolve,
		youTubeApiKey: initialYouTubeApiKey,
		youTubeCookiesEnabled: initialYouTubeCookiesEnabled,
	}: SettingsModalProps): ReactElement => {
		const modalFormId = useGeneratedHtmlId({ prefix: 'modalForm' });

		const [youTubeApiKey, setYouTubeApiKey] =
			useState(initialYouTubeApiKey);

		const [youTubeCookiesEnabled, setYouTubeCookiesEnabled] = useState(
			initialYouTubeCookiesEnabled ?? false,
		);

		return (
			<EuiModal onClose={remove} initialFocus="[name=youTubeApiKey]">
				<EuiModalHeader>
					<EuiModalHeaderTitle>
						Settings{/* LOC */}
					</EuiModalHeaderTitle>
				</EuiModalHeader>

				<EuiModalBody>
					<EuiForm
						id={modalFormId}
						component="form"
						onSubmit={(e): void => {
							e.preventDefault();

							resolve({
								youTubeApiKey: youTubeApiKey.trim(),
								youTubeCookiesEnabled: youTubeCookiesEnabled,
							});
							remove();
						}}
					>
						<EuiFormRow
							label="YouTube Data API key" /* LOC */
							helpText={
								<>
									Used to fetch timetables from YouTube video
									descriptions. The key is stored only in this
									browser.{' '}
									<EuiLink
										href="https://developers.google.com/youtube/v3/getting-started"
										target="_blank"
									>
										How to get a key
									</EuiLink>
									{/* LOC */}
								</>
							}
						>
							<EuiFieldPassword
								name="youTubeApiKey"
								type="dual"
								autoComplete="off"
								value={youTubeApiKey}
								onChange={(e): void =>
									setYouTubeApiKey(e.target.value)
								}
							/>
						</EuiFormRow>

						{initialYouTubeCookiesEnabled !== undefined && (
							<EuiFormRow
								label="YouTube cookies" /* LOC */
								helpText={
									<>
										Lets YouTube recognize your account, so
										what you play may affect your
										recommendations and ads. When this is
										off, youtube.com is used only after a
										video fails to play without cookies, and
										then until the player is closed.
										{/* LOC */}
									</>
								}
							>
								<EuiSwitch
									name="youTubeCookiesEnabled"
									label="Always play from youtube.com" /* LOC */
									checked={youTubeCookiesEnabled}
									onChange={(e): void =>
										setYouTubeCookiesEnabled(
											e.target.checked,
										)
									}
								/>
							</EuiFormRow>
						)}
					</EuiForm>
				</EuiModalBody>

				<EuiModalFooter>
					<EuiButtonEmpty onClick={remove}>
						Cancel{/* LOC */}
					</EuiButtonEmpty>

					<EuiButton type="submit" form={modalFormId} fill>
						Save{/* LOC */}
					</EuiButton>
				</EuiModalFooter>
			</EuiModal>
		);
	},
);
