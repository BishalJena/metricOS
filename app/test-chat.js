#!/usr/bin/env node
/**
 * MetricOS Chat API End-to-End Test
 * 
 * Run with: node test-chat.js
 * Or: npm run test:chat
 * 
 * Tests:
 * 1. POST /chat - Submit a query
 * 2. GET /stream-status - Poll for results
 * 3. Verify response contains expected data
 */

const API_URL = process.env.API_URL || 'http://localhost:3002';
const TEST_QUERY = process.argv[2] || 'How many users do we have?';
const MAX_POLL_ATTEMPTS = 30;
const POLL_INTERVAL_MS = 1000;

console.log('\n🧪 MetricOS Chat API Test\n');
console.log(`API URL: ${API_URL}`);
console.log(`Query: "${TEST_QUERY}"\n`);
console.log('─'.repeat(50));

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function testChat() {
    try {
        // Step 1: Submit chat request
        console.log('\n📤 Step 1: Submitting chat request...');

        const chatResponse = await fetch(`${API_URL}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: TEST_QUERY }),
        });

        if (!chatResponse.ok) {
            const error = await chatResponse.text();
            console.error(`❌ Chat request failed: ${chatResponse.status}`);
            console.error(error);
            process.exit(1);
        }

        const chatResult = await chatResponse.json();
        console.log('✅ Chat request successful');
        console.log(`   chatId: ${chatResult.chatId}`);
        console.log(`   traceId: ${chatResult.traceId}`);
        console.log(`   streamUrl: ${chatResult.streamUrl}`);

        const { chatId, traceId } = chatResult;

        // Step 2: Poll for stream updates
        console.log('\n🔄 Step 2: Polling for stream updates...');

        let attempts = 0;
        let lastStatus = '';
        let finalResult = null;

        while (attempts < MAX_POLL_ATTEMPTS) {
            attempts++;

            const streamUrl = `${API_URL}/stream-status`;
            const streamResponse = await fetch(streamUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ chatId, traceId }),
            });

            if (!streamResponse.ok) {
                const errorText = await streamResponse.text();
                console.log(`   ⚠️  Poll ${attempts}: ${streamResponse.status} - ${errorText.substring(0, 100)}`);
                await sleep(POLL_INTERVAL_MS);
                continue;
            }

            const streamData = await streamResponse.json();

            if (streamData.status !== lastStatus) {
                console.log(`   📊 Poll ${attempts}: status="${streamData.status}" - ${streamData.statusMessage}`);
                lastStatus = streamData.status;
            }

            if (streamData.status === 'complete') {
                finalResult = streamData;
                break;
            }

            if (streamData.status === 'error') {
                console.error(`   ❌ Error: ${streamData.error}`);
                finalResult = streamData;
                break;
            }

            await sleep(POLL_INTERVAL_MS);
        }

        if (!finalResult) {
            console.error(`\n❌ Timeout after ${MAX_POLL_ATTEMPTS} attempts`);
            process.exit(1);
        }

        // Step 3: Display results
        console.log('\n' + '─'.repeat(50));
        console.log('📋 Results:\n');

        if (finalResult.status === 'complete') {
            console.log('✅ STATUS: Complete');
            console.log('\n📝 RESPONSE:');
            console.log(`   ${finalResult.message}`);

            if (finalResult.sql) {
                console.log('\n💾 SQL:');
                console.log(`   ${finalResult.sql}`);
            }

            if (finalResult.dataJson) {
                console.log('\n📊 DATA:');
                try {
                    const data = JSON.parse(finalResult.dataJson);
                    console.log(`   ${JSON.stringify(data, null, 2).split('\n').join('\n   ')}`);
                } catch {
                    console.log(`   ${finalResult.dataJson}`);
                }
            }

            console.log('\n✅ TEST PASSED!');
        } else {
            console.log('❌ STATUS: Error');
            console.log(`   Error: ${finalResult.error}`);
            console.log('\n❌ TEST FAILED!');
            process.exit(1);
        }

    } catch (error) {
        console.error(`\n❌ Test error: ${error.message}`);
        console.error(error.stack);
        process.exit(1);
    }
}

// Run the test
testChat();
