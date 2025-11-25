import nlp from 'compromise';

const texts = [
    'Hello world',
    '...',
    '123',
    '!!!',
    'This is valid.'
];

texts.forEach(text => {
    const doc = nlp(text);
    console.log(`Text: "${text}"`);
    console.log(`  has(#Word): ${doc.has('#Word')}`);
    console.log(`  json: ${JSON.stringify(doc.json())}`);
});
