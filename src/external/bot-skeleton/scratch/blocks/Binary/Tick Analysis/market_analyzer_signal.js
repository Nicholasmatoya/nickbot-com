import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../../utils';

window.Blockly.Blocks.market_analyzer_signal = {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Market analyzer signal {{ field }}', { field: '%1' }),
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'SIGNAL_FIELD',
                    options: [
                        [localize('is ready'), 'READY'],
                        [localize('contract type'), 'CONTRACT'],
                        [localize('prediction'), 'PREDICTION'],
                        [localize('strategy'), 'STRATEGY'],
                        [localize('reason'), 'REASON'],
                    ],
                },
            ],
            output: null,
            outputShape: window.Blockly.OUTPUT_SHAPE_ROUND,
            colour: window.Blockly.Colours.Base.colour,
            colourSecondary: window.Blockly.Colours.Base.colourSecondary,
            colourTertiary: window.Blockly.Colours.Base.colourTertiary,
            tooltip: localize(
                'Runs the 40-tick multi-strategy analyzer on recent last digits and returns a field of the best signal'
            ),
            category: window.Blockly.Categories.Tick_Analysis,
        };
    },
    meta() {
        return {
            display_name: localize('Market Analyzer Signal'),
            description: localize(
                'Analyzes the last 40 tick digits (Over/Under, Even/Odd, Differs, Matches). "is ready" returns true when a setup is found, "contract type" returns e.g. DIGITOVER, and "prediction" returns the digit (or -1 when not applicable).'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
};

window.Blockly.JavaScript.javascriptGenerator.forBlock.market_analyzer_signal = block => {
    const field = block.getFieldValue('SIGNAL_FIELD') || 'READY';
    return [`Bot.getMarketSignal('${field}')`, window.Blockly.JavaScript.javascriptGenerator.ORDER_ATOMIC];
};
