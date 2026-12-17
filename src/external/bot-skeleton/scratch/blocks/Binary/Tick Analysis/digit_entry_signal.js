import { localize } from '@deriv-com/translations';
import { modifyContextMenu } from '../../../utils';

window.Blockly.Blocks.digit_entry_signal = {
    init() {
        this.jsonInit(this.definition());
    },
    definition() {
        return {
            message0: localize('Digit entry {{ field }} for {{ mode }} prediction {{ prediction }} over {{ window }} ticks', {
                field: '%1',
                mode: '%2',
                prediction: '%3',
                window: '%4',
            }),
            args0: [
                {
                    type: 'field_dropdown',
                    name: 'ENTRY_FIELD',
                    options: [
                        [localize('is ready'), 'READY'],
                        [localize('score'), 'SCORE'],
                        [localize('status'), 'STATUS'],
                    ],
                },
                {
                    type: 'field_dropdown',
                    name: 'ENTRY_MODE',
                    options: [
                        [localize('Over'), 'OVER'],
                        [localize('Under'), 'UNDER'],
                        [localize('Matches'), 'MATCHES'],
                        [localize('Differs'), 'DIFFERS'],
                        [localize('Even'), 'EVEN'],
                        [localize('Odd'), 'ODD'],
                    ],
                },
                {
                    type: 'field_number',
                    name: 'PREDICTION',
                    value: 2,
                    min: 0,
                    max: 9,
                    precision: 1,
                },
                {
                    type: 'field_number',
                    name: 'WINDOW',
                    value: 100,
                    min: 30,
                    max: 1000,
                    precision: 1,
                },
            ],
            output: null,
            outputShape: window.Blockly.OUTPUT_SHAPE_ROUND,
            colour: window.Blockly.Colours.Base.colour,
            colourSecondary: window.Blockly.Colours.Base.colourSecondary,
            colourTertiary: window.Blockly.Colours.Base.colourTertiary,
            tooltip: localize('Analyzes recent last digits for your chosen contract and prediction digit'),
            category: window.Blockly.Categories.Tick_Analysis,
        };
    },
    meta() {
        return {
            display_name: localize('Digit Entry Signal'),
            description: localize(
                '"is ready" returns true when every entry condition for the chosen contract and prediction is met (same rules as the Analysis tab). "score" returns 0-100, "status" returns ENTER, GOOD or WAIT.'
            ),
        };
    },
    customContextMenu(menu) {
        modifyContextMenu(menu);
    },
};

window.Blockly.JavaScript.javascriptGenerator.forBlock.digit_entry_signal = block => {
    const field = block.getFieldValue('ENTRY_FIELD') || 'READY';
    const mode = block.getFieldValue('ENTRY_MODE') || 'OVER';
    const prediction = Number(block.getFieldValue('PREDICTION')) || 0;
    const window_size = Number(block.getFieldValue('WINDOW')) || 100;
    return [
        `Bot.getDigitEntry('${field}', '${mode}', ${prediction}, ${window_size})`,
        window.Blockly.JavaScript.javascriptGenerator.ORDER_ATOMIC,
    ];
};
