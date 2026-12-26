import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type { ProviderFlowState } from '../hooks/useOAuthFlows';
import { resolveFlowView, type FlowView } from '../flowView';
import { maskProxyUrl } from '../loginProxy';
import {
  AuthLinkStep,
  CallbackStep,
  DeviceCodeStep,
  DialogTitle,
  FlowError,
  FlowStatus,
  FlowSteps,
  FlowSuccess,
  type DialogHeading,
  type FlowFeedback,
} from './FlowParts';

export interface OAuthFlowDialogProps {
  open: boolean;
  providerId: string;
  heading: DialogHeading;
  state: ProviderFlowState;
  /** 提供商专属文案：`auth_login.<id>_<suffix>` 或插件模板。 */
  text: (suffix: string) => string;
  supportsCallback: boolean;
  /** 提供商专属的登录注意事项，挂在「打开授权页」步骤标题后的 InfoTip 里。 */
  signInNote?: string;
  onStart: () => void;
  onCancel: () => void;
  onCallbackChange: (value: string) => void;
  onCallbackSubmit: () => void;
  onViewAuthFiles: () => void;
  /** 前往配置页补齐缺失的必填项（state.missingConfigField）。 */
  onConfigure: (fieldId: string) => void;
  onClose: () => void;
}

export function OAuthFlowDialog(props: OAuthFlowDialogProps) {
  const { t } = useTranslation();
  const { open, heading, state, text, onClose } = props;
  const view = resolveFlowView(state);

  return (
    <Modal
      open={open}
      onClose={onClose}
      width={500}
      title={<DialogTitle {...heading} />}
      footer={view === 'flow' ? <FlowFooter {...props} /> : undefined}
    >
      {view === 'success' ? (
        <FlowSuccess
          title={text('oauth_status_success')}
          actions={
            <>
              <Button variant="secondary" onClick={props.onViewAuthFiles}>
                {t('auth_login.view_auth_files')}
              </Button>
              <Button onClick={props.onStart}>{t('auth_login.login_another_account')}</Button>
            </>
          }
        />
      ) : (
        <FlowBody {...props} view={view} />
      )}
    </Modal>
  );
}

function FlowBody(props: OAuthFlowDialogProps & { view: Exclude<FlowView, 'success'> }) {
  const { t } = useTranslation();
  const { view, providerId, state, text, onStart } = props;

  if (view === 'setup') {
    const fieldId = state.missingConfigField;
    return (
      <div className="flex flex-col items-start gap-4">
        <div className="flex flex-col gap-1">
          <div className="text-base font-semibold text-fg-1">
            {t('auth_login.config_required_title')}
          </div>
          <p className="text-fg-3">{text('config_required')}</p>
        </div>
        <Button onClick={() => fieldId && props.onConfigure(fieldId)}>
          {t('auth_login.go_to_config')}
        </Button>
      </div>
    );
  }

  if (view !== 'flow') {
    return (
      <div className="flex flex-col items-start gap-4">
        {view === 'failed' && (
          <FlowError>
            {text('oauth_status_error')} {state.error || ''}
          </FlowError>
        )}
        <Button onClick={onStart}>
          {view === 'failed' ? t('auth_login.restart_login') : text('oauth_button')}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {state.proxyUrl && (
        <p className="flex flex-wrap gap-x-2 text-xs text-fg-3">
          <span>{t('auth_login.login_proxy_in_use')}</span>
          <code className="min-w-0 font-mono wrap-anywhere text-fg-1">
            {maskProxyUrl(state.proxyUrl)}
          </code>
        </p>
      )}
      {providerId === 'devin' && state.state && state.status === 'error' && (
        <FlowError>{t('auth_login.devin_oauth_retry_hint')}</FlowError>
      )}
      {state.cancelError && (
        <FlowError>
          {t('auth_login.devin_oauth_cancel_error')} {state.cancelError}
        </FlowError>
      )}
      <FlowSteps>
        <AuthLinkStep
          url={state.url}
          note={props.signInNote}
          title={t('auth_login.step_open_auth_page')}
          openLabel={text('open_link')}
          copyLabel={text('copy_link')}
          pendingLabel={t('auth_login.generating_link')}
        />
        {state.userCode && <DeviceCodeStep code={state.userCode} />}
        {props.supportsCallback && <ProviderCallbackStep {...props} />}
      </FlowSteps>
    </div>
  );
}

function ProviderCallbackStep({
  providerId,
  state,
  onCallbackChange,
  onCallbackSubmit,
}: OAuthFlowDialogProps) {
  const { t } = useTranslation();
  const isDevin = providerId === 'devin';
  const texts = providerId === 'xai' || isDevin ? providerId : 'oauth';

  let feedback: FlowFeedback | undefined;
  if (state.callbackValidation) {
    feedback = { tone: 'error', text: state.callbackValidation };
  } else if (state.callbackStatus === 'error') {
    feedback = {
      tone: 'error',
      text: `${t('auth_login.oauth_callback_status_error')} ${state.callbackError || ''}`,
    };
  } else if (state.callbackStatus === 'success' && state.status === 'waiting') {
    feedback = { tone: 'success', text: t('auth_login.oauth_callback_status_success') };
  }

  return (
    <CallbackStep
      title={t(
        providerId === 'xai' ? 'auth_login.xai_callback_label' : 'auth_login.oauth_callback_label'
      )}
      hint={t(`auth_login.${texts}_callback_hint`)}
      aside={t('auth_login.optional_step')}
      placeholder={t(`auth_login.${texts}_callback_placeholder`)}
      submitLabel={t('auth_login.oauth_callback_button')}
      value={state.callbackUrl || ''}
      disabled={!state.url || (isDevin && (state.cancelling || state.status !== 'waiting'))}
      submitting={state.callbackSubmitting}
      feedback={feedback}
      onChange={onCallbackChange}
      onSubmit={onCallbackSubmit}
    />
  );
}

function FlowFooter({ providerId, state, text, onStart, onCancel }: OAuthFlowDialogProps) {
  const { t } = useTranslation();
  const failed = state.status === 'error';
  const generating = !failed && !state.url;
  // Devin 会话在服务端可能仍挂着：必须先取消才能重开
  const canCancel = providerId === 'devin' && Boolean(state.state);

  return (
    <FlowStatus
      tone={generating ? 'busy' : failed ? 'error' : 'waiting'}
      label={
        generating
          ? t('auth_login.generating_link')
          : failed
            ? `${text('oauth_status_error')} ${state.error || ''}`
            : text('oauth_status_waiting')
      }
    >
      {canCancel ? (
        <Button variant="ghost" size="sm" onClick={onCancel} loading={state.cancelling}>
          {t('auth_login.devin_oauth_cancel')}
        </Button>
      ) : failed ? (
        <Button variant="ghost" size="sm" onClick={onStart}>
          {t('auth_login.restart_login')}
        </Button>
      ) : (
        <span className="text-xs text-fg-3">{t('auth_login.waiting_background_hint')}</span>
      )}
    </FlowStatus>
  );
}
