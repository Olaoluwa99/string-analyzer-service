const express = require('express');
const crypto = require('crypto');
const cors = require('cors');
const helmet = require('helmet');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// In-memory storage
const stringsDB = [];

// String analyzer utility
function analyzeString(value) {
    const length = value.length;

    // Palindrome check (case-insensitive)
    const normalized = value.toLowerCase().replace(/\s/g, '');
    const is_palindrome = normalized === normalized.split('').reverse().join('');

    // Unique characters
    const uniqueChars = new Set(value);
    const unique_characters = uniqueChars.size;

    // Word count
    const trimmed = value.trim();
    const word_count = trimmed === '' ? 0 : trimmed.split(/\s+/).length;

    // SHA-256 hash
    const sha256_hash = crypto.createHash('sha256').update(value).digest('hex');

    // Character frequency map
    const character_frequency_map = {};
    for (const char of value) {
        character_frequency_map[char] = (character_frequency_map[char] || 0) + 1;
    }

    return {
        length,
        is_palindrome,
        unique_characters,
        word_count,
        sha256_hash,
        character_frequency_map
    };
}

// Natural language parser
function parseNaturalLanguage(query) {
    const filters = {};
    const lowerQuery = query.toLowerCase();

    // Palindrome patterns
    if (/palindrom/i.test(lowerQuery)) {
        filters.is_palindrome = true;
    }

    // Word count patterns
    if (/single word/i.test(lowerQuery)) {
        filters.word_count = 1;
    } else if (/two words/i.test(lowerQuery)) {
        filters.word_count = 2;
    } else {
        const wordMatch = lowerQuery.match(/(\d+)\s+words?/);
        if (wordMatch) {
            filters.word_count = parseInt(wordMatch[1]);
        }
    }

    // Length patterns - "longer than X"
    const longerMatch = lowerQuery.match(/longer than (\d+)/);
    if (longerMatch) {
        filters.min_length = parseInt(longerMatch[1]) + 1;
    }

    // Length patterns - "shorter than X"
    const shorterMatch = lowerQuery.match(/shorter than (\d+)/);
    if (shorterMatch) {
        filters.max_length = parseInt(shorterMatch[1]) - 1;
    }

    // Length patterns - "at least X characters"
    const atLeastMatch = lowerQuery.match(/at least (\d+)/);
    if (atLeastMatch) {
        filters.min_length = parseInt(atLeastMatch[1]);
    }

    // Contains character patterns - more flexible matching
    let containsMatch = lowerQuery.match(/contain(?:s|ing)?\s+(?:the\s+)?(?:letter|character)\s+([a-z])/i);
    if (!containsMatch) {
        // Try alternate pattern: "with the letter X"
        containsMatch = lowerQuery.match(/with\s+(?:the\s+)?(?:letter|character)\s+([a-z])/i);
    }
    if (!containsMatch) {
        // Try simpler pattern: just "letter X" or "character X"
        containsMatch = lowerQuery.match(/(?:letter|character)\s+([a-z])/i);
    }
    if (containsMatch) {
        filters.contains_character = containsMatch[1].toLowerCase();
    }

    // Special case: "first vowel" means 'a'
    if (/first vowel/i.test(lowerQuery)) {
        filters.contains_character = 'a';
    }

    // Check for conflicting filters
    if (filters.min_length && filters.max_length && filters.min_length > filters.max_length) {
        throw new Error('Conflicting filters: min_length cannot be greater than max_length');
    }

    return filters;
}

// Apply filters to strings
function applyFilters(strings, filters) {
    return strings.filter(item => {
        if (filters.is_palindrome !== undefined && item.properties.is_palindrome !== filters.is_palindrome) {
            return false;
        }

        if (filters.min_length !== undefined && item.properties.length < filters.min_length) {
            return false;
        }

        if (filters.max_length !== undefined && item.properties.length > filters.max_length) {
            return false;
        }

        if (filters.word_count !== undefined && item.properties.word_count !== filters.word_count) {
            return false;
        }

        if (filters.contains_character !== undefined) {
            const char = filters.contains_character.toLowerCase();
            if (!item.value.toLowerCase().includes(char)) {
                return false;
            }
        }

        return true;
    });
}

// Routes

// IMPORTANT: Specific routes must come BEFORE parameterized routes

// 5. GET /strings/filter-by-natural-language - Natural Language Filtering
app.get('/strings/filter-by-natural-language', (req, res) => {
    const query = req.query.query;

    if (!query) {
        return res.status(400).json({ error: 'Missing "query" parameter' });
    }

    let filters;
    try {
        filters = parseNaturalLanguage(query);
    } catch (error) {
        if (error.message.includes('Conflicting filters')) {
            return res.status(422).json({ error: error.message });
        }
        return res.status(400).json({ error: 'Unable to parse natural language query' });
    }

    // If no filters were parsed, return error
    if (Object.keys(filters).length === 0) {
        return res.status(400).json({ error: 'Unable to parse natural language query' });
    }

    // Apply filters
    const filtered = applyFilters(stringsDB, filters);

    res.status(200).json({
        data: filtered,
        count: filtered.length,
        interpreted_query: {
            original: query,
            parsed_filters: filters
        }
    });
});

// 1. POST /strings - Create/Analyze String
app.post('/strings', (req, res) => {
    const { value } = req.body;

    // Validation
    if (!value && value !== '') {
        return res.status(400).json({ error: 'Missing "value" field in request body' });
    }

    if (typeof value !== 'string') {
        return res.status(422).json({ error: 'Invalid data type for "value" (must be string)' });
    }

    // Analyze string
    const properties = analyzeString(value);

    // Check if string already exists
    const existing = stringsDB.find(item => item.id === properties.sha256_hash);
    if (existing) {
        return res.status(409).json({ error: 'String already exists in the system' });
    }

    // Create new string record
    const stringRecord = {
        id: properties.sha256_hash,
        value: value,
        properties: properties,
        created_at: new Date().toISOString()
    };

    stringsDB.push(stringRecord);

    res.status(201).json(stringRecord);
});

// 3. GET /strings - Get All Strings with Filtering
app.get('/strings', (req, res) => {
    const filters = {};

    // Parse query parameters
    if (req.query.is_palindrome !== undefined) {
        if (req.query.is_palindrome === 'true') {
            filters.is_palindrome = true;
        } else if (req.query.is_palindrome === 'false') {
            filters.is_palindrome = false;
        } else {
            return res.status(400).json({ error: 'Invalid value for is_palindrome (must be true or false)' });
        }
    }

    if (req.query.min_length !== undefined) {
        const minLength = parseInt(req.query.min_length);
        if (isNaN(minLength) || minLength < 0) {
            return res.status(400).json({ error: 'Invalid value for min_length (must be non-negative integer)' });
        }
        filters.min_length = minLength;
    }

    if (req.query.max_length !== undefined) {
        const maxLength = parseInt(req.query.max_length);
        if (isNaN(maxLength) || maxLength < 0) {
            return res.status(400).json({ error: 'Invalid value for max_length (must be non-negative integer)' });
        }
        filters.max_length = maxLength;
    }

    if (req.query.word_count !== undefined) {
        const wordCount = parseInt(req.query.word_count);
        if (isNaN(wordCount) || wordCount < 0) {
            return res.status(400).json({ error: 'Invalid value for word_count (must be non-negative integer)' });
        }
        filters.word_count = wordCount;
    }

    if (req.query.contains_character !== undefined) {
        if (req.query.contains_character.length !== 1) {
            return res.status(400).json({ error: 'Invalid value for contains_character (must be single character)' });
        }
        filters.contains_character = req.query.contains_character;
    }

    // Apply filters
    const filtered = applyFilters(stringsDB, filters);

    res.status(200).json({
        data: filtered,
        count: filtered.length,
        filters_applied: filters
    });
});

// 2. GET /strings/:string_value - Get Specific String (MUST be after /strings and /strings/filter-by-natural-language)
app.get('/strings/:string_value', (req, res) => {
    const stringValue = decodeURIComponent(req.params.string_value);

    const found = stringsDB.find(item => item.value === stringValue);

    if (!found) {
        return res.status(404).json({ error: 'String does not exist in the system' });
    }

    res.status(200).json(found);
});

// 4. DELETE /strings/:string_value - Delete String
app.delete('/strings/:string_value', (req, res) => {
    const stringValue = decodeURIComponent(req.params.string_value);

    const index = stringsDB.findIndex(item => item.value === stringValue);

    if (index === -1) {
        return res.status(404).json({ error: 'String does not exist in the system' });
    }

    stringsDB.splice(index, 1);

    res.status(204).send();
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
    console.log(`String Analyzer Service running on port ${PORT}`);
    console.log(`Base URL: http://localhost:${PORT}`);
});

module.exports = app;