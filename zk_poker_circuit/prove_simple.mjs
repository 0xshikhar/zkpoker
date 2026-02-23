import fs from 'fs';
import { execSync } from 'child_process';

const proverToml = `
p1 = "1"
p2 = "2"
winner = "3"
`;

fs.writeFileSync("Prover.toml", proverToml);
console.log("Wrote simplified Prover.toml");

const ENV = `export HOME=/tmp && export PATH=/tmp/nargo_bin/nargo-x86_64-apple-darwin:/tmp/.bb/bin:$PATH`;

try {
    console.log("Compiling circuit...");
    execSync(`${ENV} && nargo compile`, { stdio: "inherit" });

    console.log("Generating witness...");
    execSync(`${ENV} && nargo execute`, { stdio: "inherit" });

    console.log("Generating UltraHonk Proof using native bb...");
    execSync(`${ENV} && bb prove -b ./target/zk_poker_circuit.json -w ./target/zk_poker_circuit.gz -o target --scheme ultra_honk --output_format bytes_and_fields`, { stdio: "inherit" });
    execSync(`${ENV} && bb write_vk -b ./target/zk_poker_circuit.json -o target --scheme ultra_honk --output_format bytes_and_fields`, { stdio: "inherit" });

    console.log("Cleaning up Aztec bb weird artifact folders...");
    if (fs.existsSync('target/vk/vk')) {
        execSync("mv target/vk/vk target/vk.tmp && rmdir target/vk && mv target/vk.tmp target/vk");
    }

    console.log("Done! Proof saved to ./target/proof and Public Inputs saved to ./target/public_inputs");
} catch (e) {
    console.error("Failed!", e);
}
