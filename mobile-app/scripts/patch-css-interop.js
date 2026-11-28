const fs = require('fs');
const path = require('path');

const baseDir = path.resolve(__dirname, '..', 'node_modules', 'react-native-css-interop', 'dist', 'runtime');

// 1. Patch wrap-jsx.js
const wrapJsxPath = path.join(baseDir, 'wrap-jsx.js');
if (fs.existsSync(wrapJsxPath)) {
    let content = fs.readFileSync(wrapJsxPath, 'utf8');
    if (!content.includes('typeof fn !== "function"')) {
        content = content.replace(
            /return jsx\.call\(jsx, type, props, \.\.\.rest\);/,
            `let fn = jsx;
        if (typeof fn !== "function") {
            try {
                const rt = require("react/jsx-runtime");
                fn = rt.jsx || rt.jsxs;
            } catch {}
            if (typeof fn !== "function") {
                try {
                    const devRt = require("react/jsx-dev-runtime");
                    fn = devRt.jsxDEV;
                } catch {}
            }
        }
        if (typeof fn !== "function") {
            const React = require("react");
            return React.createElement(type, props, ...(props && props.children ? (Array.isArray(props.children) ? props.children : [props.children]) : []));
        }
        try {
            return fn.call(fn, type, props, ...rest);
        } catch (err) {
            const React = require("react");
            return React.createElement(type, props, ...(props && props.children ? (Array.isArray(props.children) ? props.children : [props.children]) : []));
        }`
        );
        fs.writeFileSync(wrapJsxPath, content, 'utf8');
        console.log('[patch-css-interop] Patched wrap-jsx.js for React 19 compatibility.');
    }
}

// 2. Patch jsx-dev-runtime.js
const jsxDevPath = path.join(baseDir, 'jsx-dev-runtime.js');
if (fs.existsSync(jsxDevPath)) {
    let content = fs.readFileSync(jsxDevPath, 'utf8');
    if (!content.includes('react_jsx_runtime_1')) {
        content = content.replace(
            /exports\.jsxs = \(0, wrap_jsx_1\.default\)\(jsx_dev_runtime_1\.default\.jsxs\);\s*exports\.jsx = \(0, wrap_jsx_1\.default\)\(jsx_dev_runtime_1\.default\.jsx\);/,
            `const react_jsx_runtime_1 = require("react/jsx-runtime");
exports.jsxs = (0, wrap_jsx_1.default)(jsx_dev_runtime_1.default.jsxs || react_jsx_runtime_1.jsxs || jsx_dev_runtime_1.default.jsxDEV);
exports.jsx = (0, wrap_jsx_1.default)(jsx_dev_runtime_1.default.jsx || react_jsx_runtime_1.jsx || jsx_dev_runtime_1.default.jsxDEV);`
        );
        fs.writeFileSync(jsxDevPath, content, 'utf8');
        console.log('[patch-css-interop] Patched jsx-dev-runtime.js for React 19 compatibility.');
    }
}

// 3. Patch jsx-runtime.js
const jsxRuntimePath = path.join(baseDir, 'jsx-runtime.js');
if (fs.existsSync(jsxRuntimePath)) {
    let content = fs.readFileSync(jsxRuntimePath, 'utf8');
    if (!content.includes('react_jsx_dev_1')) {
        content = content.replace(
            /exports\.jsxDEV = \(0, wrap_jsx_1\.default\)\(jsx_runtime_1\.default\.jsxDEV\);/,
            `const react_jsx_dev_1 = require("react/jsx-dev-runtime");
exports.jsxDEV = (0, wrap_jsx_1.default)(jsx_runtime_1.default.jsxDEV || react_jsx_dev_1.jsxDEV || jsx_runtime_1.default.jsx);`
        );
        fs.writeFileSync(jsxRuntimePath, content, 'utf8');
        console.log('[patch-css-interop] Patched jsx-runtime.js for React 19 compatibility.');
    }
}

// 4. Patch web/color-scheme.js to avoid throwing unhandled exception when darkMode is 'media'
const colorSchemeWebPath = path.join(baseDir, 'web', 'color-scheme.js');
if (fs.existsSync(colorSchemeWebPath)) {
    let content = fs.readFileSync(colorSchemeWebPath, 'utf8');
    let modified = false;

    // Remove any accidental top-level return if previously patched
    if (content.includes('darkModeValue = flags[1];\r\n        if (darkMode === "media") return;')) {
        content = content.replace('darkModeValue = flags[1];\r\n        if (darkMode === "media") return;', 'darkModeValue = flags[1];');
        modified = true;
    }
    if (content.includes('darkModeValue = flags[1];\n        if (darkMode === "media") return;')) {
        content = content.replace('darkModeValue = flags[1];\n        if (darkMode === "media") return;', 'darkModeValue = flags[1];');
        modified = true;
    }

    // Prevent throwing in set(value)
    const throwTarget = `if (darkMode === "media") {
            throw new Error("Cannot manually set color scheme, as dark mode is type 'media'. Please use StyleSheet.setFlag('darkMode', 'class')");
        }`;
    const throwTargetCrlf = `if (darkMode === "media") {\r\n            throw new Error("Cannot manually set color scheme, as dark mode is type 'media'. Please use StyleSheet.setFlag('darkMode', 'class')");\r\n        }`;

    if (content.includes(throwTarget)) {
        content = content.replace(throwTarget, 'if (darkMode === "media") { return; }');
        modified = true;
    } else if (content.includes(throwTargetCrlf)) {
        content = content.replace(throwTargetCrlf, 'if (darkMode === "media") { return; }');
        modified = true;
    }

    if (modified) {
        fs.writeFileSync(colorSchemeWebPath, content, 'utf8');
        console.log('[patch-css-interop] Patched web/color-scheme.js to prevent darkMode media crash.');
    }
}

