import {
  Brain,
  type IconComponent,
  Lock,
  MessageCircle,
  Mic,
  Monitor,
  Moon,
  Palette,
  Sparkles,
  Sun,
  Wrench
} from '@/lib/icons'
import type { ThemeMode } from '@/themes/context'

import type { DesktopConfigSection } from './types'

// Provider group definitions used to fold raw env-var names like
// ``XAI_API_KEY`` into a single "xAI" card with a friendly label, short
// description, and signup URL. Membership is determined by longest
// prefix match (see ``providerGroup`` in helpers.ts) so more specific
// prefixes (``MINIMAX_CN_``) correctly beat their general parents
// (``MINIMAX_``). New providers should be added here so they get their
// own card in Settings → Keys instead of being lumped into "Other".
interface ProviderPrefix {
  prefix: string
  name: string
  /** Optional one-line tagline shown beneath the group name. */
  description?: string
  /** Optional canonical signup/console URL surfaced from the card header. */
  docsUrl?: string
  /** Lower numbers float to the top of the providers list. */
  priority: number
}

export const EMPTY_SELECT_VALUE = '__hermes_empty__'
export const CONTROL_TEXT = 'text-xs'

export const PROVIDER_GROUPS: ProviderPrefix[] = [
  {
    prefix: 'NOUS_',
    name: 'Nous Portal',
    description: 'Hosted Hermes & Nous-trained models',
    docsUrl: 'https://portal.nousresearch.com',
    priority: 0
  },
  {
    prefix: 'OPENROUTER_',
    name: 'OpenRouter',
    description: 'Aggregator for hundreds of frontier models',
    docsUrl: 'https://openrouter.ai/keys',
    priority: 1
  },
  {
    prefix: 'ANTHROPIC_',
    name: 'Anthropic',
    description: 'Claude API access (Sonnet, Opus, Haiku)',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    priority: 2
  },
  {
    prefix: 'XAI_',
    name: 'xAI',
    description: 'Grok models (use OAuth for SuperGrok / Premium+)',
    docsUrl: 'https://console.x.ai/',
    priority: 3
  },
  {
    prefix: 'GOOGLE_',
    name: 'Gemini',
    description: 'Google AI Studio (Gemini 1.5 / 2.0 / 2.5)',
    docsUrl: 'https://aistudio.google.com/app/apikey',
    priority: 4
  },
  { prefix: 'GEMINI_', name: 'Gemini', priority: 4 },
  { prefix: 'HERMES_GEMINI_', name: 'Gemini', priority: 4 },
  {
    prefix: 'DEEPSEEK_',
    name: 'DeepSeek',
    description: 'Direct DeepSeek API (V3.x, R1)',
    docsUrl: 'https://platform.deepseek.com/api_keys',
    priority: 5
  },
  {
    prefix: 'DASHSCOPE_',
    name: 'DashScope (Qwen)',
    description: 'Alibaba Cloud DashScope — Qwen and multi-vendor models',
    docsUrl: 'https://modelstudio.console.alibabacloud.com/',
    priority: 6
  },
  { prefix: 'HERMES_QWEN_', name: 'DashScope (Qwen)', priority: 6 },
  {
    prefix: 'GLM_',
    name: 'GLM / Z.AI',
    description: 'Zhipu GLM-4.6 and Z.AI hosted endpoints',
    docsUrl: 'https://z.ai/',
    priority: 7
  },
  { prefix: 'ZAI_', name: 'GLM / Z.AI', priority: 7 },
  { prefix: 'Z_AI_', name: 'GLM / Z.AI', priority: 7 },
  {
    prefix: 'KIMI_',
    name: 'Kimi / Moonshot',
    description: 'Moonshot Kimi K2 / coding endpoints',
    docsUrl: 'https://platform.moonshot.cn/',
    priority: 8
  },
  {
    prefix: 'KIMI_CN_',
    name: 'Kimi (China)',
    description: 'Moonshot China endpoint',
    docsUrl: 'https://platform.moonshot.cn/',
    priority: 9
  },
  {
    prefix: 'MINIMAX_',
    name: 'MiniMax',
    description: 'MiniMax-M2 and Hailuo international endpoints',
    docsUrl: 'https://www.minimax.io/',
    priority: 10
  },
  {
    prefix: 'MINIMAX_CN_',
    name: 'MiniMax (China)',
    description: 'MiniMax mainland China endpoint',
    docsUrl: 'https://www.minimaxi.com/',
    priority: 11
  },
  {
    prefix: 'HF_',
    name: 'Hugging Face',
    description: 'Inference Providers — 20+ open models via router.huggingface.co',
    docsUrl: 'https://huggingface.co/settings/tokens',
    priority: 12
  },
  {
    prefix: 'OPENCODE_ZEN_',
    name: 'OpenCode Zen',
    description: 'Pay-as-you-go access to curated coding models',
    docsUrl: 'https://opencode.ai/auth',
    priority: 13
  },
  {
    prefix: 'OPENCODE_GO_',
    name: 'OpenCode Go',
    description: '$10/month subscription for open coding models',
    docsUrl: 'https://opencode.ai/auth',
    priority: 14
  },
  {
    prefix: 'NVIDIA_',
    name: 'NVIDIA NIM',
    description: 'build.nvidia.com or your own local NIM endpoint',
    docsUrl: 'https://build.nvidia.com/',
    priority: 15
  },
  {
    prefix: 'OLLAMA_',
    name: 'Ollama Cloud',
    description: 'Cloud-hosted open models from ollama.com',
    docsUrl: 'https://ollama.com/settings',
    priority: 16
  },
  {
    prefix: 'LM_',
    name: 'LM Studio',
    description: 'Local LM Studio server (OpenAI-compatible)',
    docsUrl: 'https://lmstudio.ai/docs/local-server',
    priority: 17
  },
  {
    prefix: 'STEPFUN_',
    name: 'StepFun',
    description: 'StepFun Step Plan coding models',
    docsUrl: 'https://platform.stepfun.com/',
    priority: 18
  },
  {
    prefix: 'XIAOMI_',
    name: 'Xiaomi MiMo',
    description: 'MiMo-V2.5 and Xiaomi proprietary models',
    docsUrl: 'https://platform.xiaomimimo.com',
    priority: 19
  },
  {
    prefix: 'ARCEEAI_',
    name: 'Arcee AI',
    description: 'Arcee-hosted small + medium models',
    docsUrl: 'https://chat.arcee.ai/',
    priority: 20
  },
  { prefix: 'ARCEE_', name: 'Arcee AI', priority: 20 },
  {
    prefix: 'GMI_',
    name: 'GMI Cloud',
    description: 'GMI Cloud GPU + model serving',
    docsUrl: 'https://www.gmicloud.ai/',
    priority: 21
  },
  {
    prefix: 'AZURE_FOUNDRY_',
    name: 'Azure Foundry',
    description: 'Azure AI Foundry custom endpoints (OpenAI / Anthropic-compatible)',
    docsUrl: 'https://ai.azure.com/',
    priority: 22
  },
  {
    prefix: 'AWS_',
    name: 'AWS Bedrock',
    description: 'Authenticate via AWS profile + region',
    docsUrl: 'https://docs.aws.amazon.com/bedrock/latest/userguide/bedrock-regions.html',
    priority: 23
  }
]

export const BUILTIN_PERSONALITIES = [
  'helpful',
  'concise',
  'technical',
  'creative',
  'teacher',
  'kawaii',
  'catgirl',
  'pirate',
  'shakespeare',
  'surfer',
  'noir',
  'uwu',
  'philosopher',
  'hype'
]

// Schema-side select overrides for desktop-relevant enum fields whose
// backend schema only declares a string type.
export const ENUM_OPTIONS: Record<string, string[]> = {
  'agent.image_input_mode': ['auto', 'native', 'text'],
  'approvals.mode': ['manual', 'smart', 'off'],
  'code_execution.mode': ['project', 'strict'],
  'context.engine': ['compressor', 'default', 'custom'],
  'delegation.reasoning_effort': ['', 'minimal', 'low', 'medium', 'high', 'xhigh'],
  'memory.provider': ['', 'builtin', 'honcho'],
  'stt.elevenlabs.model_id': ['scribe_v2', 'scribe_v1'],
  'stt.local.model': ['tiny', 'base', 'small', 'medium', 'large-v3'],
  'tts.openai.voice': ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']
}

export const FIELD_LABELS: Record<string, string> = {
  model: 'settings.fields.model',
  model_context_length: 'settings.fields.modelContextLength',
  fallback_providers: 'settings.fields.fallbackProviders',
  toolsets: 'settings.fields.toolsets',
  timezone: 'settings.fields.timezone',
  'display.personality': 'settings.fields.displayPersonality',
  'display.show_reasoning': 'settings.fields.displayShowReasoning',
  'agent.max_turns': 'settings.fields.agentMaxTurns',
  'agent.image_input_mode': 'settings.fields.agentImageInputMode',
  'terminal.cwd': 'settings.fields.terminalCwd',
  'terminal.backend': 'settings.fields.terminalBackend',
  'terminal.timeout': 'settings.fields.terminalTimeout',
  'terminal.persistent_shell': 'settings.fields.terminalPersistentShell',
  'terminal.env_passthrough': 'settings.fields.terminalEnvPassthrough',
  file_read_max_chars: 'settings.fields.fileReadMaxChars',
  'tool_output.max_bytes': 'settings.fields.toolOutputMaxBytes',
  'tool_output.max_lines': 'settings.fields.toolOutputMaxLines',
  'tool_output.max_line_length': 'settings.fields.toolOutputMaxLineLength',
  'code_execution.mode': 'settings.fields.codeExecutionMode',
  'approvals.mode': 'settings.fields.approvalsMode',
  'approvals.timeout': 'settings.fields.approvalsTimeout',
  'approvals.mcp_reload_confirm': 'settings.fields.approvalsMcpReloadConfirm',
  command_allowlist: 'settings.fields.commandAllowlist',
  'security.redact_secrets': 'settings.fields.securityRedactSecrets',
  'security.allow_private_urls': 'settings.fields.securityAllowPrivateUrls',
  'browser.allow_private_urls': 'settings.fields.browserAllowPrivateUrls',
  'browser.auto_local_for_private_urls': 'settings.fields.browserAutoLocalForPrivateUrls',
  'checkpoints.enabled': 'settings.fields.checkpointsEnabled',
  'checkpoints.max_snapshots': 'settings.fields.checkpointsMaxSnapshots',
  'voice.record_key': 'settings.fields.voiceRecordKey',
  'voice.max_recording_seconds': 'settings.fields.voiceMaxRecordingSeconds',
  'voice.auto_tts': 'settings.fields.voiceAutoTts',
  'stt.enabled': 'settings.fields.sttEnabled',
  'stt.provider': 'settings.fields.sttProvider',
  'stt.local.model': 'settings.fields.sttLocalModel',
  'stt.local.language': 'settings.fields.sttLocalLanguage',
  'stt.elevenlabs.model_id': 'settings.fields.sttElevenlabsModelId',
  'stt.elevenlabs.language_code': 'settings.fields.sttElevenlabsLanguageCode',
  'stt.elevenlabs.tag_audio_events': 'settings.fields.sttElevenlabsTagAudioEvents',
  'stt.elevenlabs.diarize': 'settings.fields.sttElevenlabsDiarize',
  'tts.provider': 'settings.fields.ttsProvider',
  'tts.edge.voice': 'settings.fields.ttsEdgeVoice',
  'tts.openai.model': 'settings.fields.ttsOpenaiModel',
  'tts.openai.voice': 'settings.fields.ttsOpenaiVoice',
  'tts.elevenlabs.voice_id': 'settings.fields.ttsElevenlabsVoiceId',
  'tts.elevenlabs.model_id': 'settings.fields.ttsElevenlabsModelId',
  'memory.memory_enabled': 'settings.fields.memoryMemoryEnabled',
  'memory.user_profile_enabled': 'settings.fields.memoryUserProfileEnabled',
  'memory.memory_char_limit': 'settings.fields.memoryMemoryCharLimit',
  'memory.user_char_limit': 'settings.fields.memoryUserCharLimit',
  'memory.provider': 'settings.fields.memoryProvider',
  'context.engine': 'settings.fields.contextEngine',
  'compression.enabled': 'settings.fields.compressionEnabled',
  'compression.threshold': 'settings.fields.compressionThreshold',
  'compression.target_ratio': 'settings.fields.compressionTargetRatio',
  'compression.protect_last_n': 'settings.fields.compressionProtectLastN',
  'agent.api_max_retries': 'settings.fields.agentApiMaxRetries',
  'agent.service_tier': 'settings.fields.agentServiceTier',
  'agent.tool_use_enforcement': 'settings.fields.agentToolUseEnforcement',
  'delegation.model': 'settings.fields.delegationModel',
  'delegation.provider': 'settings.fields.delegationProvider',
  'delegation.max_iterations': 'settings.fields.delegationMaxIterations',
  'delegation.max_concurrent_children': 'settings.fields.delegationMaxConcurrentChildren',
  'delegation.child_timeout_seconds': 'settings.fields.delegationChildTimeoutSeconds',
  'delegation.reasoning_effort': 'settings.fields.delegationReasoningEffort'
}

export const FIELD_DESCRIPTIONS: Record<string, string> = {
  model: 'settings.fieldDescriptions.model',
  model_context_length: 'settings.fieldDescriptions.modelContextLength',
  fallback_providers: 'settings.fieldDescriptions.fallbackProviders',
  'display.personality': 'settings.fieldDescriptions.displayPersonality',
  timezone: 'settings.fieldDescriptions.timezone',
  'display.show_reasoning': 'settings.fieldDescriptions.displayShowReasoning',
  'agent.image_input_mode': 'settings.fieldDescriptions.agentImageInputMode',
  'terminal.cwd': 'settings.fieldDescriptions.terminalCwd',
  'code_execution.mode': 'settings.fieldDescriptions.codeExecutionMode',
  'terminal.persistent_shell': 'settings.fieldDescriptions.terminalPersistentShell',
  'terminal.env_passthrough': 'settings.fieldDescriptions.terminalEnvPassthrough',
  file_read_max_chars: 'settings.fieldDescriptions.fileReadMaxChars',
  'approvals.mode': 'settings.fieldDescriptions.approvalsMode',
  'approvals.timeout': 'settings.fieldDescriptions.approvalsTimeout',
  'security.redact_secrets': 'settings.fieldDescriptions.securityRedactSecrets',
  'checkpoints.enabled': 'settings.fieldDescriptions.checkpointsEnabled',
  'memory.memory_enabled': 'settings.fieldDescriptions.memoryMemoryEnabled',
  'memory.user_profile_enabled': 'settings.fieldDescriptions.memoryUserProfileEnabled',
  'context.engine': 'settings.fieldDescriptions.contextEngine',
  'compression.enabled': 'settings.fieldDescriptions.compressionEnabled',
  'voice.auto_tts': 'settings.fieldDescriptions.voiceAutoTts',
  'stt.enabled': 'settings.fieldDescriptions.sttEnabled',
  'stt.elevenlabs.language_code': 'settings.fieldDescriptions.sttElevenlabsLanguageCode',
  'agent.max_turns': 'settings.fieldDescriptions.agentMaxTurns'
}

// Curated desktop config surface: only fields a user might tune from the app.
export const SECTIONS: DesktopConfigSection[] = [
  {
    id: 'model',
    labelKey: 'settings.navigation.model',
    icon: Sparkles,
    keys: ['model_context_length', 'fallback_providers']
  },
  {
    id: 'chat',
    labelKey: 'settings.navigation.chat',
    icon: MessageCircle,
    keys: ['display.personality', 'timezone', 'display.show_reasoning', 'agent.image_input_mode']
  },
  {
    id: 'appearance',
    labelKey: 'settings.navigation.appearance',
    icon: Palette,
    keys: []
  },
  {
    id: 'workspace',
    labelKey: 'settings.navigation.workspace',
    icon: Monitor,
    keys: [
      'terminal.cwd',
      'code_execution.mode',
      'terminal.persistent_shell',
      'terminal.env_passthrough',
      'file_read_max_chars'
    ]
  },
  {
    id: 'safety',
    labelKey: 'settings.navigation.safety',
    icon: Lock,
    keys: [
      'approvals.mode',
      'approvals.timeout',
      'approvals.mcp_reload_confirm',
      'command_allowlist',
      'security.redact_secrets',
      'security.allow_private_urls',
      'browser.allow_private_urls',
      'browser.auto_local_for_private_urls',
      'checkpoints.enabled'
    ]
  },
  {
    id: 'memory',
    labelKey: 'settings.navigation.memory',
    icon: Brain,
    keys: [
      'memory.memory_enabled',
      'memory.user_profile_enabled',
      'memory.memory_char_limit',
      'memory.user_char_limit',
      'memory.provider',
      'context.engine',
      'compression.enabled',
      'compression.threshold',
      'compression.target_ratio',
      'compression.protect_last_n'
    ]
  },
  {
    id: 'voice',
    labelKey: 'settings.navigation.voice',
    icon: Mic,
    keys: [
      'tts.provider',
      'stt.enabled',
      'stt.provider',
      'voice.auto_tts',
      'tts.edge.voice',
      'tts.openai.model',
      'tts.openai.voice',
      'tts.elevenlabs.voice_id',
      'tts.elevenlabs.model_id',
      'stt.local.model',
      'stt.local.language',
      'stt.elevenlabs.model_id',
      'stt.elevenlabs.language_code',
      'stt.elevenlabs.tag_audio_events',
      'stt.elevenlabs.diarize',
      'voice.record_key',
      'voice.max_recording_seconds'
    ]
  },
  {
    id: 'advanced',
    labelKey: 'settings.navigation.advanced',
    icon: Wrench,
    keys: [
      'toolsets',
      'terminal.backend',
      'terminal.timeout',
      'tool_output.max_bytes',
      'tool_output.max_lines',
      'tool_output.max_line_length',
      'checkpoints.max_snapshots',
      'agent.max_turns',
      'agent.api_max_retries',
      'agent.service_tier',
      'agent.tool_use_enforcement',
      'delegation.model',
      'delegation.provider',
      'delegation.max_iterations',
      'delegation.max_concurrent_children',
      'delegation.child_timeout_seconds',
      'delegation.reasoning_effort'
    ]
  }
]

export interface ModeOption {
  id: ThemeMode
  label: string
  icon: IconComponent
}

export const MODE_OPTIONS: ModeOption[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor }
]
