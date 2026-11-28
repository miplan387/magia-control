import * as Blockly from 'blockly';

export const CONTROL_MAGIA_DARK_THEME = Blockly.Theme.defineTheme(
  'controlMagiaDark',
  {
    name: 'controlMagiaDark',
    base: Blockly.Themes.Classic,
    blockStyles: {
      program_blocks: {
        colourPrimary: '#7C3AED',
        colourSecondary: '#6D28D9',
        colourTertiary: '#A78BFA',
      },
      gpio_blocks: {
        colourPrimary: '#0284C7',
        colourSecondary: '#0369A1',
        colourTertiary: '#00D4FF',
      },
      sensor_blocks: {
        colourPrimary: '#059669',
        colourSecondary: '#047857',
        colourTertiary: '#34D399',
      },
      modules_blocks: {
        colourPrimary: '#0F766E',
        colourSecondary: '#115E59',
        colourTertiary: '#00F5D4',
      },
      serial_blocks: {
        colourPrimary: '#D97706',
        colourSecondary: '#B45309',
        colourTertiary: '#FBBF24',
      },
      logic_blocks: {
        colourPrimary: '#2563EB',
        colourSecondary: '#1D4ED8',
        colourTertiary: '#60A5FA',
      },
      loop_blocks: {
        colourPrimary: '#0D9488',
        colourSecondary: '#0F766E',
        colourTertiary: '#2DD4BF',
      },
      math_blocks: {
        colourPrimary: '#4F46E5',
        colourSecondary: '#4338CA',
        colourTertiary: '#818CF8',
      },
      text_blocks: {
        colourPrimary: '#0891B2',
        colourSecondary: '#0E7490',
        colourTertiary: '#22D3EE',
      },
      variable_blocks: {
        colourPrimary: '#C026D3',
        colourSecondary: '#A21CAF',
        colourTertiary: '#FF00E5',
      },
      procedure_blocks: {
        colourPrimary: '#DB2777',
        colourSecondary: '#BE185D',
        colourTertiary: '#F472B6',
      },
    },
    categoryStyles: {
      program_category: { colour: '#7C3AED' },
      gpio_category: { colour: '#00D4FF' },
      sensor_category: { colour: '#10B981' },
      modules_category: { colour: '#00F5D4' },
      serial_category: { colour: '#F59E0B' },
      logic_category: { colour: '#3B82F6' },
      loop_category: { colour: '#14B8A6' },
      math_category: { colour: '#6366F1' },
      text_category: { colour: '#06B6D4' },
      variable_category: { colour: '#FF00E5' },
      procedure_category: { colour: '#EC4899' },
    },
    componentStyles: {
      workspaceBackgroundColour: '#042525',
      toolboxBackgroundColour: '#031C1D',
      toolboxForegroundColour: '#F0FDFB',
      flyoutBackgroundColour: '#063735',
      flyoutForegroundColour: '#F0FDFB',
      flyoutOpacity: 0.96,
      scrollbarColour: '#00F5D4',
      scrollbarOpacity: 0.45,
      insertionMarkerColour: '#00F5D4',
      insertionMarkerOpacity: 0.4,
      cursorColour: '#FF00E5',
    },
    fontStyle: {
      family: '"Inter", "Roboto", sans-serif',
      weight: '600',
      size: 12,
    },
  },
);

export const CONTROL_MAGIA_LIGHT_THEME = Blockly.Theme.defineTheme(
  'controlMagiaLight',
  {
    name: 'controlMagiaLight',
    base: Blockly.Themes.Classic,
    blockStyles: {
      program_blocks: {
        colourPrimary: '#7C3AED',
        colourSecondary: '#6D28D9',
        colourTertiary: '#C4B5FD',
      },
      gpio_blocks: {
        colourPrimary: '#0284C7',
        colourSecondary: '#0369A1',
        colourTertiary: '#38BDF8',
      },
      sensor_blocks: {
        colourPrimary: '#059669',
        colourSecondary: '#047857',
        colourTertiary: '#6EE7B7',
      },
      modules_blocks: {
        colourPrimary: '#0F766E',
        colourSecondary: '#115E59',
        colourTertiary: '#2DD4BF',
      },
      serial_blocks: {
        colourPrimary: '#D97706',
        colourSecondary: '#B45309',
        colourTertiary: '#FCD34D',
      },
      variable_blocks: {
        colourPrimary: '#C026D3',
        colourSecondary: '#A21CAF',
        colourTertiary: '#F0ABFC',
      },
      procedure_blocks: {
        colourPrimary: '#DB2777',
        colourSecondary: '#BE185D',
        colourTertiary: '#F9A8D4',
      },
    },
    categoryStyles: {
      program_category: { colour: '#7C3AED' },
      gpio_category: { colour: '#0284C7' },
      sensor_category: { colour: '#059669' },
      modules_category: { colour: '#0F766E' },
      serial_category: { colour: '#D97706' },
      logic_category: { colour: '#2563EB' },
      loop_category: { colour: '#0D9488' },
      math_category: { colour: '#4F46E5' },
      text_category: { colour: '#0891B2' },
      variable_category: { colour: '#C026D3' },
      procedure_category: { colour: '#DB2777' },
    },
    componentStyles: {
      workspaceBackgroundColour: '#F0FDFA',
      toolboxBackgroundColour: '#FFFFFF',
      toolboxForegroundColour: '#042F2E',
      flyoutBackgroundColour: '#CCFBF1',
      flyoutForegroundColour: '#042F2E',
      flyoutOpacity: 0.96,
      scrollbarColour: '#0D9488',
      scrollbarOpacity: 0.45,
      insertionMarkerColour: '#0D9488',
      insertionMarkerOpacity: 0.4,
      cursorColour: '#C026D3',
    },
    fontStyle: {
      family: '"Inter", "Roboto", sans-serif',
      weight: '600',
      size: 12,
    },
  },
);
