module.exports = {
    transform: {
        '^.+\\.[cm]?[jt]sx?$': [
            require.resolve('babel-jest'),
            {
                presets: [require.resolve('@babel/preset-typescript')],
                overrides: [
                    {
                        test: ['**/*.jsx', '**/*.tsx'],
                        presets: [
                            [
                                require.resolve('@babel/preset-react'),
                                {
                                    runtime: 'automatic',
                                },
                            ],
                        ],
                    },
                ],
                plugins: [
                    require.resolve('@babel/plugin-transform-dynamic-import'),
                    require.resolve('@babel/plugin-transform-export-namespace-from'),
                    require.resolve('@babel/plugin-transform-modules-commonjs'),
                    require.resolve('babel-plugin-transform-vite-meta-env'),
                ],
            },
        ],
    },
    transformIgnorePatterns: [
        '<rootDir>/../node_modules/(?!entities/|sanitize-html/node_modules/(?:htmlparser2|dom-serializer|domelementtype|domhandler|domutils)/)',
    ],
};
