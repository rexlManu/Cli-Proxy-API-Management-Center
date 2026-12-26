import {
  createContext,
  useContext,
  useId,
  type ComponentProps,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { cn } from 'cn';
import { Card, CardContent, CardHeader } from '@/components/ayane/card';
import { FieldError } from '@/components/ayane/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ayane/input-group';
import { Collapsible } from '@/components/ui/Collapsible';
import { Select, type SelectOption } from '@/components/ui/Select';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { InfoTip } from '@/components/ui/Tooltip';
import { configFieldDomId } from '../../searchIndex';

/** The wash on the row a search result opened. useFieldJump adds it and takes it away. */
export const FIELD_HIGHLIGHT_CLASS = 'bg-brand-a16';

/** A sheet inside a sheet would show, so lists in a disclosure render as plain rows. */
const InsideSheet = createContext(false);

/* ======================================================================
   设置行：开关 / 输入 / 下拉 / 区块编辑器共用同一副骨架——
   左列「标题（+ InfoTip）+ 错误」，右列控件；只有控件槽的内容不同。
   行排在一张卡片里，只用一条分隔线隔开。

   说明文字（description / hint）默认不占版面：标题后挂一个 InfoTip 承载，
   同时以 sr-only 副本留在 DOM 里，控件的 aria-describedby 照旧指向它。
   需要常驻页面的说明（安全提示、不可逆后果）传 keepDescriptionVisible / keepHintVisible。
   错误始终可见。
   ====================================================================== */

/** 说明文字：默认进 InfoTip + 视觉隐藏副本；keepVisible 时照旧作为可见的一行。 */
function DescriptionText({
  id,
  keepVisible,
  children,
}: {
  id?: string;
  keepVisible: boolean;
  children: ReactNode;
}) {
  return (
    <div id={id} className={keepVisible ? 'max-w-2xl text-xs wrap-anywhere text-fg-3' : 'sr-only'}>
      {children}
    </div>
  );
}

type SettingCopy = {
  /** 搜索锚点：行本身即锚点（DOM id 见 configFieldDomId）。 */
  fieldId: string;
  label: string;
  /**
   * 行说明。默认收进标题后的 InfoTip（悬停 / 聚焦 / 点按可见），
   * 并以视觉隐藏副本保留给读屏（控件 aria-describedby 指向它）。
   */
  description?: ReactNode;
  /**
   * 让 description 作为可见的一行留在标题下方，而不是收进 InfoTip。
   * 只给「不读就会出错」的说明用：安全相关、破坏性或不可逆后果、含链接等可交互内容。
   */
  keepDescriptionVisible?: boolean;
  error?: string;
};

type SettingIds = { controlId: string; labelId: string; hintId: string; errorId: string };

function useSettingIds(fieldId: string): SettingIds {
  const controlId = useId();
  return {
    controlId,
    labelId: `${controlId}-${fieldId}-label`,
    hintId: `${controlId}-hint`,
    errorId: `${controlId}-error`,
  };
}

function describedBy(ids: SettingIds, description: ReactNode, error?: string) {
  return (
    [error ? ids.errorId : '', description ? ids.hintId : ''].filter(Boolean).join(' ') || undefined
  );
}

type RowKind = 'toggle' | 'input' | 'block';
type ControlSize = 'sm' | 'md' | 'lg';

/** The control's column. Below 512px it goes under the label instead. */
const CONTROL_COLUMN: Record<ControlSize, string> = {
  sm: '@lg:grid-cols-[minmax(0,1fr)_min(160px,42%)]',
  md: '@lg:grid-cols-[minmax(0,1fr)_min(280px,50%)]',
  lg: '@lg:grid-cols-[minmax(0,1fr)_min(400px,58%)]',
};

/** The highlight fades out through this transition; the row itself never moves. */
const ROW = 'relative min-w-0 scroll-my-6 px-4 transition-colors duration-(--t-slow)';

function SettingRow({
  fieldId,
  label,
  description,
  keepDescriptionVisible = false,
  error,
  ids,
  kind,
  size,
  labelFor,
  control,
}: SettingCopy & {
  ids: SettingIds;
  kind: RowKind;
  size?: ControlSize;
  /** 有单一控件时标题即 <label htmlFor>；区块编辑器无单一控件，标题只作分组名。 */
  labelFor?: string;
  control: ReactNode;
}) {
  return (
    <div
      id={configFieldDomId(fieldId)}
      data-slot="setting-row"
      data-size={size}
      className={cn(
        ROW,
        'grid items-center gap-x-6',
        kind === 'toggle' && 'min-h-11 grid-cols-[minmax(0,1fr)_auto] py-2.5',
        kind === 'input' && 'min-h-11 gap-y-2 py-3 @lg:py-1.75',
        kind === 'block' && 'gap-y-3 py-3',
        size && CONTROL_COLUMN[size]
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="min-w-0 text-sm font-medium wrap-anywhere text-fg-1">
          {labelFor ? (
            <label id={ids.labelId} htmlFor={labelFor}>
              {label}
            </label>
          ) : (
            <span id={ids.labelId}>{label}</span>
          )}
          {description && !keepDescriptionVisible ? (
            <InfoTip content={description} label={label} descriptionId={ids.hintId} />
          ) : null}
        </div>
        {description ? (
          <DescriptionText id={ids.hintId} keepVisible={keepDescriptionVisible}>
            {description}
          </DescriptionText>
        ) : null}
        {error ? <FieldError id={ids.errorId}>{error}</FieldError> : null}
      </div>
      <div className="min-w-0">{control}</div>
    </div>
  );
}

export function ToggleSetting({
  checked,
  disabled,
  onChange,
  ...copy
}: Omit<SettingCopy, 'error'> & {
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const ids = useSettingIds(copy.fieldId);
  return (
    <SettingRow
      {...copy}
      ids={ids}
      kind="toggle"
      labelFor={ids.controlId}
      control={
        <ToggleSwitch
          id={ids.controlId}
          checked={checked}
          disabled={disabled}
          onChange={onChange}
          ariaDescribedBy={describedBy(ids, copy.description)}
        />
      }
    />
  );
}

type NativeInputProps = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'placeholder' | 'min' | 'max' | 'autoComplete'
>;

export function TextSetting({
  value,
  disabled,
  onChange,
  size = 'md',
  adornment,
  type = 'text',
  placeholder,
  min,
  max,
  autoComplete,
  ...copy
}: SettingCopy &
  NativeInputProps & {
    value: string;
    disabled?: boolean;
    onChange: (value: string) => void;
    /** sm = 数字 / 时长；md = 普通文本；lg = URL、路径、UA 等长文本。 */
    size?: ControlSize;
    /** 输入框内右侧的状态标记（如 keepalive 为 0 时的「已禁用」）。 */
    adornment?: ReactNode;
  }) {
  const ids = useSettingIds(copy.fieldId);
  return (
    <SettingRow
      {...copy}
      ids={ids}
      kind="input"
      size={size}
      labelFor={ids.controlId}
      control={
        // Always a group: a field that gains or loses its adornment while typing keeps focus.
        <InputGroup role="presentation">
          <InputGroupInput
            id={ids.controlId}
            type={type}
            value={value}
            placeholder={placeholder}
            min={min}
            max={max}
            autoComplete={autoComplete}
            spellCheck={false}
            disabled={disabled}
            aria-invalid={Boolean(copy.error)}
            aria-describedby={describedBy(ids, copy.description, copy.error)}
            onChange={(event) => onChange(event.target.value)}
          />
          {adornment ? (
            <InputGroupAddon align="inline-end">
              <InputGroupText>{adornment}</InputGroupText>
            </InputGroupAddon>
          ) : null}
        </InputGroup>
      }
    />
  );
}

export function SelectSetting<T extends string>({
  value,
  options,
  disabled,
  onChange,
  size = 'md',
  ...copy
}: SettingCopy & {
  value: T;
  options: ReadonlyArray<SelectOption & { value: T }>;
  disabled?: boolean;
  onChange: (value: T) => void;
  size?: ControlSize;
}) {
  const ids = useSettingIds(copy.fieldId);
  return (
    <SettingRow
      {...copy}
      ids={ids}
      kind="input"
      size={size}
      labelFor={ids.controlId}
      control={
        <Select
          id={ids.controlId}
          value={value}
          options={options}
          disabled={disabled}
          ariaLabelledBy={ids.labelId}
          ariaDescribedBy={describedBy(ids, copy.description, copy.error)}
          ariaInvalid={copy.error ? true : undefined}
          onChange={(next) => onChange(next as T)}
        />
      }
    />
  );
}

export type BlockSettingA11y = { describedBy?: string; invalid: boolean };

/**
 * 区块编辑器行（字符串列表、ICE 服务器等）：标题与说明在上，编辑器在下独占整行。
 * 编辑器外包 role="group"，以标题命名、以说明/错误描述；
 * children 传函数时可拿到 describedBy 自行挂到内部控件上。
 */
export function BlockSetting({
  children,
  ...copy
}: SettingCopy & {
  children: ReactNode | ((a11y: BlockSettingA11y) => ReactNode);
}) {
  const ids = useSettingIds(copy.fieldId);
  const a11y = {
    describedBy: describedBy(ids, copy.description, copy.error),
    invalid: Boolean(copy.error),
  };
  return (
    <SettingRow
      {...copy}
      ids={ids}
      kind="block"
      control={
        <div
          role="group"
          aria-labelledby={ids.labelId}
          aria-describedby={a11y.describedBy}
          aria-invalid={a11y.invalid || undefined}
        >
          {typeof children === 'function' ? children(a11y) : children}
        </div>
      }
    />
  );
}

/** A setting that lives elsewhere: the same row, with a link or button as its control. */
export function LinkSetting({ children, ...copy }: SettingCopy & { children: ReactNode }) {
  const ids = useSettingIds(copy.fieldId);
  return <SettingRow {...copy} ids={ids} kind="toggle" control={children} />;
}

/** 自带标题区的区块（如插件源认证编辑器）：只提供锚点与整行单元格，不渲染标题。 */
export function SettingCell({ fieldId, children }: { fieldId: string; children: ReactNode }) {
  return (
    <div id={configFieldDomId(fieldId)} data-slot="setting-row" className={cn(ROW, 'py-3')}>
      {children}
    </div>
  );
}

/**
 * 设置组：可选的组标题 + 一列设置行。自成一张卡片；在折叠组里则是卡片中的一段。
 * 输入行在窄容器里改为上下堆叠（容器查询）。
 */
export function SettingList({
  title,
  description,
  keepDescriptionVisible = false,
  children,
}: {
  title?: string;
  /** 组说明：默认收进组标题后的 InfoTip；没有 title 时不渲染。 */
  description?: ReactNode;
  /** 让组说明作为可见的一行留在组标题下方。 */
  keepDescriptionVisible?: boolean;
  children: ReactNode;
}) {
  const insideSheet = useContext(InsideSheet);
  const heading = title ? (
    <>
      <div className="min-w-0">
        <h3
          className={cn(
            'inline',
            insideSheet ? 'text-xs font-medium text-fg-3' : 'text-base font-semibold tracking-tight'
          )}
        >
          {title}
        </h3>
        {description && !keepDescriptionVisible ? (
          <InfoTip content={description} label={title} />
        ) : null}
      </div>
      {description && keepDescriptionVisible ? (
        <p className="max-w-2xl text-xs text-fg-3">{description}</p>
      ) : null}
    </>
  ) : null;
  const rows = (
    <div data-slot="setting-list" className="@container min-w-0 divide-y divide-line">
      {children}
    </div>
  );

  if (insideSheet) {
    // 有组标题才是带名分区；无标题时只是一个列表容器。
    const Group = title ? 'section' : 'div';
    return (
      <Group className="min-w-0">
        {heading ? (
          <header className="flex flex-col gap-0.5 px-4 pt-4 pb-1">{heading}</header>
        ) : null}
        {rows}
      </Group>
    );
  }
  return (
    <Card className={cn('gap-0 overflow-hidden pb-0', !heading && 'pt-0')}>
      {heading ? <CardHeader className="pb-3">{heading}</CardHeader> : null}
      <CardContent className={cn('px-0', heading && 'border-t border-line')}>{rows}</CardContent>
    </Card>
  );
}

/** One sheet for the disclosures of a section, a line between them. */
export function SettingDisclosures({ children }: { children: ReactNode }) {
  return <Card className="gap-0 divide-y divide-line overflow-hidden py-0">{children}</Card>;
}

/** Settings few people need: a row of `SettingDisclosures` that opens in place. */
export function SettingDisclosure({
  label,
  children,
  ...props
}: Omit<ComponentProps<typeof Collapsible>, 'flush'>) {
  return (
    <Collapsible
      {...props}
      flush
      className="p-1"
      label={<span className="text-base font-semibold tracking-tight">{label}</span>}
    >
      <div className="@container -mx-1 mt-1 -mb-1 divide-y divide-line border-t border-line">
        <InsideSheet value>{children}</InsideSheet>
      </div>
    </Collapsible>
  );
}

/* ---------- 布局与区块编辑器内部原语 ---------- */

export function FieldGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-3">
      {children}
    </div>
  );
}

// Stable, stateless anchor around a searchable block that is not a setting row
// (payload rule groups). Search jumps target its DOM id and pulse-highlight it.
export function FieldAnchor({ fieldId, children }: { fieldId: string; children: ReactNode }) {
  return (
    <div
      id={configFieldDomId(fieldId)}
      className="min-w-0 scroll-my-6 transition-colors duration-(--t-slow)"
    >
      {children}
    </div>
  );
}

/** 独立的可见提示行（折叠组正文开头的作用域说明等）；需要关联控件时传 id 供 aria-describedby 引用。 */
export function FieldHint({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <div id={id} className="px-4 py-3 text-xs text-fg-3">
      {children}
    </div>
  );
}

/**
 * 区块编辑器内部的「标签在上」字段（载荷规则等多控件表单）。
 * hint 默认收进标签后的 InfoTip；传了 hintId 时另留一个视觉隐藏副本，
 * 供调用方挂到控件的 aria-describedby。keepHintVisible 时照旧在控件下方显示。
 */
export function FieldShell({
  label,
  labelId,
  htmlFor,
  hint,
  hintId,
  keepHintVisible = false,
  error,
  errorId,
  children,
}: {
  label: string;
  labelId?: string;
  htmlFor?: string;
  hint?: string;
  hintId?: string;
  /** 让 hint 作为可见的一行留在控件下方，而不是收进 InfoTip。 */
  keepHintVisible?: boolean;
  error?: string;
  errorId?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-w-0 flex-col gap-1.5">
      <div className="min-w-0 text-xs font-medium text-fg-2">
        <label id={labelId} htmlFor={htmlFor}>
          {label}
        </label>
        {hint && !keepHintVisible ? (
          <InfoTip content={hint} label={label} descriptionId={hintId} />
        ) : null}
      </div>
      {children}
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
      {hint && (keepHintVisible || hintId) ? (
        <DescriptionText id={hintId} keepVisible={keepHintVisible}>
          {hint}
        </DescriptionText>
      ) : null}
    </div>
  );
}
