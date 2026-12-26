import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { resetGrantHasNoUsage, type AnthropicResetGrant } from '@/services/api/claudeResetGrants';
import { formatInstantShort, parseIsoToMs } from '@/utils/quota';
import { Choice, ChoiceList } from '../../components/ChoiceList';
import { resetGrantKind } from './resetGrantChoice';

type ChoiceProps = {
  grants: readonly AnthropicResetGrant[];
  selected: string | null;
  canRedeemGrant: (id: string) => boolean;
  onSelect: (id: string) => void;
};

/** The radios are the choice; there is no second confirmation dialog. */
export function ClaudeResetGrantChoices({
  grants,
  selected,
  canRedeemGrant,
  onSelect,
}: ChoiceProps) {
  const { t } = useTranslation();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold text-fg-1">{t('claude_reset.choose_grant')}</legend>
      {grants.length === 0 && <p className="text-fg-3">{t('claude_reset.no_grants')}</p>}
      <ChoiceList
        aria-label={t('claude_reset.choose_grant')}
        value={selected}
        onValueChange={(id) => onSelect(String(id))}
      >
        {grants.map((grant) => {
          const expiry = parseIsoToMs(grant.endsAt);
          const available = canRedeemGrant(grant.id);
          return (
            <Choice key={grant.id} value={grant.id} disabled={!available}>
              <span className="grid min-w-0 gap-0.5 wrap-anywhere tabular-nums">
                <strong className="font-semibold">
                  {t(`claude_reset.kind_${resetGrantKind(grant)}`)} · {grant.label || grant.id}
                </strong>
                <span>
                  {t('claude_reset.count', { left: grant.resetsLeft, total: grant.resetsTotal })}
                </span>
                <span>
                  {t('claude_reset.grant_expiry', {
                    date:
                      expiry === null
                        ? t('claude_reset.expiry_unknown')
                        : formatInstantShort(expiry),
                  })}
                </span>
                {/* Only Fable spends differently from what its row says; keep that visible. */}
                {grant.givesBackWeekly && <span>{t('claude_reset.fable_hint')}</span>}
                {resetGrantHasNoUsage(grant) && <span>{t('claude_reset.no_usage')}</span>}
                {!available && !resetGrantHasNoUsage(grant) && (
                  <span>{t('claude_reset.grant_unavailable')}</span>
                )}
              </span>
            </Choice>
          );
        })}
      </ChoiceList>
    </fieldset>
  );
}

type Props = ChoiceProps & {
  open: boolean;
  busy: boolean;
  loading: boolean;
  pendingGrantId?: string;
  message: string;
  name: string;
  onConfirm: () => void;
  onClose: () => void;
};

export function ClaudeResetGrantDialog(props: Props) {
  const { t } = useTranslation();
  const selectedGrant = props.grants.find((grant) => grant.id === props.selected);
  return (
    <Modal
      open={props.open}
      title={t('claude_reset.title')}
      onClose={props.onClose}
      closeDisabled={props.busy}
      footer={
        <>
          <Button variant="ghost" onClick={props.onClose} disabled={props.busy}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={props.onConfirm}
            loading={props.busy}
            disabled={!props.selected || !props.canRedeemGrant(props.selected)}
          >
            {t(props.pendingGrantId ? 'claude_reset.retry' : 'claude_reset.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p>
          {t(props.pendingGrantId ? 'claude_reset.retry_confirm' : 'claude_reset.confirm_text', {
            name: props.name,
          })}
        </p>
        {props.loading ? (
          <p role="status" aria-busy="true" className="text-fg-3">
            {t('common.loading')}
          </p>
        ) : (
          <ClaudeResetGrantChoices {...props} />
        )}
        {props.message && (
          <p role="status" className="wrap-anywhere text-warn">
            {t(`claude_reset.${props.message}`)}
          </p>
        )}
        {selectedGrant && (
          <p className="wrap-anywhere text-fg-1" aria-live="polite">
            {t('claude_reset.selected_grant', {
              kind: t(`claude_reset.kind_${resetGrantKind(selectedGrant)}`),
              label: selectedGrant.label || selectedGrant.id,
            })}
          </p>
        )}
      </div>
    </Modal>
  );
}
