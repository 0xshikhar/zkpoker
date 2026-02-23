#!/usr/bin/env bun
import { $ } from "bun";
import { Keypair } from "@stellar/stellar-sdk";

const NETWORK = 'testnet';
const RPC_URL = 'https://soroban-testnet.stellar.org';
const NETWORK_PASSPHRASE = 'Test SDF Network ; September 2015';

async function testnetAccountExists(address: string): Promise<boolean> {
    const res = await fetch(`https://horizon-testnet.stellar.org/accounts/${address}`, { method: 'GET' });
    if (res.status === 404) return false;
    return true;
}

async function ensureTestnetFunded(address: string): Promise<void> {
    if (await testnetAccountExists(address)) return;
    console.log(`💰 Funding ${address} via friendbot...`);
    const fundRes = await fetch(`https://friendbot.stellar.org?addr=${address}`, { method: 'GET' });
    if (!fundRes.ok) {
        throw new Error(`Friendbot funding failed (${fundRes.status}) for ${address}`);
    }
    for (let attempt = 0; attempt < 10; attempt++) {
        await new Promise((r) => setTimeout(r, 750));
        if (await testnetAccountExists(address)) return;
    }
}

async function main() {
    console.log('📝 Generating ephemeral admin identity for verifier deployment...');
    const adminKeypair = Keypair.random();
    const adminAddress = adminKeypair.publicKey();
    const adminSecret = adminKeypair.secret();

    await ensureTestnetFunded(adminAddress);
    console.log(`✅ admin funded: ${adminAddress}`);

    console.log("🚀 Deploying Soroban ZK Verifier...");

    const wasmPath = "../Noirlang-Experiments/rs-soroban-ultrahonk/rs_soroban_ultrahonk.wasm";
    const vkPath = "../Noirlang-Experiments/zk_poker_circuit/target/vk";

    try {
        const deployResult = await $`stellar contract deploy --wasm ${wasmPath} --source-account ${adminSecret} --rpc-url ${RPC_URL} --network-passphrase "${NETWORK_PASSPHRASE}" -- --vk_bytes-file-path ${vkPath}`.text();
        const contractId = deployResult.trim();
        console.log(`\n🎉 VERIFIER DEPLOYED SUCCESSFULLY!`);
        console.log(`===============================================`);
        console.log(`Contract ID: ${contractId}`);
        console.log(`===============================================`);

        // Write just this ID out so we can use it later
        await Bun.write('verifier_deployment.json', JSON.stringify({ verifierId: contractId }, null, 2));

    } catch (err) {
        console.error("❌ Deployment failed:", err);
    }
}

main();
