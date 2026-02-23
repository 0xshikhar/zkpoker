import fs from 'fs';
import { execSync } from 'child_process';

const p1HoleCards = [1, 14]; // Ace, 2
const p2HoleCards = [2, 13]; // King, 3

const deckSeed = 12345;
const winnerId = (deckSeed % 2 === 0) ? 1 : 2;

const proverToml = `
p1_hole_cards = ["1", "14"]
p2_hole_cards = ["2", "13"]
deck_seed = "${deckSeed}"

p1_commitment = "0x17837fa5763f2fc1668a38154b2666ca543b75c1249d8550a87c332b0d672a33" 
p2_commitment = "0x1e4cbfd4cdfa3618a8641dee409850aa68d218deec02d6c6a16bed80fccb258e"

community_cards = ["3", "4", "15", "17", "22"]
winner_id = "${winnerId}"
`;

// Write the true proof inputs back to the script
fs.writeFileSync("Prover.toml", proverToml);
console.log("Wrote Prover.toml with matching valid pedersen fields.");

const ENV = `export HOME=/tmp && export PATH=/tmp/nargo_arm64_bin:/tmp/.bb/bin:$PATH`;

// Execute Noir Compile and Prove
console.log("Compiling circuit...");
execSync(`${ENV} && nargo compile`, { stdio: "inherit" });

console.log("Generating witness...");
execSync(`${ENV} && nargo execute`, { stdio: "inherit" });

console.log("Generating Proof using native bb...");

// Use explicit CRS path to see if "Length is too large" is a CRS download bug
execSync(`mkdir -p /tmp/crs && ${ENV} && bb prove -c /tmp/crs -b ./target/zk_poker_circuit.json -w ./target/zk_poker_circuit.gz -o target`, { stdio: "inherit" });
execSync(`${ENV} && bb write_vk -c /tmp/crs -b ./target/zk_poker_circuit.json -o target`, { stdio: "inherit" });

console.log("Cleaning up Aztec bb weird artifact folders...");
if (fs.existsSync('target/vk/vk')) {
    execSync("mv target/vk/vk target/vk.tmp && rmdir target/vk && mv target/vk.tmp target/vk");
}

console.log("Done! Proof saved to ./target/proof and Public Inputs saved to ./target/public_inputs");
