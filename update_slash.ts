import fs = require('fs');
import path = require('path');

function processDirectory(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
            processDirectory(fullPath);
        } else if (file.endsWith('.js')) {
            let content = fs.readFileSync(fullPath, 'utf8');
            
            // Check if it's already updated
            if (content.includes('.setIntegrationTypes(')) {
                continue;
            }

            // Replace new SlashCommandBuilder()
            if (content.includes('new SlashCommandBuilder()')) {
                content = content.replace(
                    /new SlashCommandBuilder\(\)/g,
                    'new SlashCommandBuilder().setIntegrationTypes([0, 1]).setContexts([0, 1, 2])'
                );
                fs.writeFileSync(fullPath, content, 'utf8');
                console.log(`Updated ${fullPath}`);
            } else {
                console.log(`Skipped ${fullPath} (no SlashCommandBuilder found)`);
            }
        }
    }
}

const targetDir = path.join(__dirname, 'src', 'commands', 'slash');
processDirectory(targetDir);
console.log('Done!');
