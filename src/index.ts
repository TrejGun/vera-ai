#!/usr/bin/env node

import {Server} from "@modelcontextprotocol/sdk/server/index.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListResourcesRequestSchema,
    ListResourceTemplatesRequestSchema,
    ListToolsRequestSchema,
    ReadResourceRequestSchema,
    Resource,
    Tool,
} from "@modelcontextprotocol/sdk/types.js";

import {books} from "./tools/books.js";
import {EXCHANGE_RATES} from "./tools/currencies.js";


// Create resources for books
const BOOK_RESOURCES: Resource[] = books.map((book, i) => {
    return {
        uri: `books://book/${i + 1}`,
        name: book.Title,
        description: `Book: ${book.Title} by ${book.Authors}`,
        mimeType: "application/json",
        metadata: {
            id: i + 1,
            title: book.Title,
            authors: book.Authors,
            year: book['Publish Date (Year)'],
            category: book.Category,
        }
    };
});

// Currency exchange resource
const CURRENCY_RESOURCE: Resource = {
    uri: "currency://exchange",
    name: "Currency Exchange",
    description: "Dynamic currency exchange rate service",
    mimeType: "application/json",
    metadata: {
        supportedCurrencies: Object.keys(EXCHANGE_RATES),
        lastUpdated: new Date().toISOString()
    }
};

const ALL_RESOURCES: Resource[] = [...BOOK_RESOURCES, CURRENCY_RESOURCE];

// Helper functions
function filterBooks(filters: any = {}) {
    let filteredBooks = [...books];

    if (filters.category) {
        const targetCategory = filters.category.toLowerCase();
        filteredBooks = filteredBooks.filter(book =>
            book.Category.toLowerCase().includes(targetCategory)
        );
    }

    if (filters.year) {
        filteredBooks = filteredBooks.filter(book =>
            book['Publish Date (Year)'].toString() === filters.year.toString()
        );
    }

    if (filters.author) {
        const targetAuthor = filters.author.toLowerCase();
        filteredBooks = filteredBooks.filter(book =>
            book.Authors.toLowerCase().includes(targetAuthor)
        );
    }

    if (filters.title) {
        const targetTitle = filters.title.toLowerCase();
        filteredBooks = filteredBooks.filter(book =>
            book.Title.toLowerCase().includes(targetTitle)
        );
    }

    return filteredBooks;
}

function convertCurrency(from: string, to: string, amount: number) {
    from = from.toUpperCase();
    to = to.toUpperCase();

    // @ts-ignore
    if (!EXCHANGE_RATES[from]) {
        throw new Error(`Currency ${from} is not supported`);
    }

    // @ts-ignore
    if (!EXCHANGE_RATES[from][to]) {
        throw new Error(`Exchange rate from ${from} to ${to} is not available`);
    }

    // @ts-ignore
    const rate = EXCHANGE_RATES[from][to];
    const convertedAmount = amount * rate;

    return {
        from,
        to,
        amount,
        convertedAmount: Math.round(convertedAmount * 100) / 100,
        rate,
        timestamp: new Date().toISOString()
    };
}

export const SEARCH_BOOKS_TOOL: Tool = {
    name: "search_books",
    description: "Search and filter books by various criteria",
    inputSchema: {
        type: "object",
        properties: {
            category: {
                type: "string",
                description: "Filter by category"
            },
            year: {
                type: "number",
                description: "Filter by publication year",
            },
            author: {
                type: "string",
                description: "Filter by author name (partial match)"
            },
            title: {
                type: "string",
                description: "Search by title (partial match)"
            },
            limit: {
                type: "number",
                description: "Maximum number of results to return",
                default: 10
            },
            offset: {
                type: "number",
                description: "Number of results to skip for pagination",
                default: 0
            }
        },
        additionalProperties: false
    }
};

export const CURRENCY_EXCHANGE_TOOL: Tool = {
    name: "currency_exchange",
    description: "Convert currency amounts using current exchange rates",
    inputSchema: {
        type: "object",
        properties: {
            from: {
                type: "string",
                description: "Source currency code (e.g., USD, EUR)"
            },
            to: {
                type: "string",
                description: "Target currency code (e.g., USD, EUR)"
            },
            amount: {
                type: "number",
                description: "Amount to convert"
            }
        },
        required: ["from", "to", "amount"],
        additionalProperties: false
    }
};

export const GET_SUPPORTED_CURRENCIES_TOOL: Tool = {
    name: "get_supported_currencies",
    description: "Get list of supported currencies for exchange",
    inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false
    }
};

// The server instance
const server = new Server({
    name: "vera-io-server",
    version: "1.0.0",
}, {
    capabilities: {
        tools: {},
        resources: {
            subscribe: false,
            listChanged: false,
        }
    },
});

// Tool handlers
server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: [
        SEARCH_BOOKS_TOOL,
        CURRENCY_EXCHANGE_TOOL,
        GET_SUPPORTED_CURRENCIES_TOOL
    ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const {name, arguments: args = {}} = request.params;

    try {
        switch (name) {
            case SEARCH_BOOKS_TOOL.name:
                const filteredBooks = filterBooks(args);
                const limit = args.limit as number || 10;
                const offset = args.offset as number || 0;
                const paginatedBooks = filteredBooks.slice(offset, offset + limit);

                return {
                    content: [{
                        type: "text",
                        text: JSON.stringify({
                            books: paginatedBooks,
                            totalCount: filteredBooks.length,
                            limit,
                            offset,
                            hasMore: offset + limit < filteredBooks.length
                        }, null, 2)
                    }]
                };

            case CURRENCY_EXCHANGE_TOOL.name:
                if (!args.from || !args.to || !args.amount) {
                    throw new Error("Missing required parameters: from, to, and amount are required");
                }

                if (typeof args.amount !== 'number' || args.amount < 0) {
                    throw new Error("Amount must be a positive number");
                }

                const conversion = convertCurrency(args.from as string, args.to as string, args.amount);
                return {
                    content: [{
                        type: "text",
                        text: JSON.stringify(conversion, null, 2)
                    }]
                };

            case GET_SUPPORTED_CURRENCIES_TOOL.name:
                return {
                    content: [{
                        type: "text",
                        text: JSON.stringify({
                            supportedCurrencies: Object.keys(EXCHANGE_RATES),
                            totalPairs: Object.keys(EXCHANGE_RATES).reduce((acc, from) =>
                                acc + Object.keys(EXCHANGE_RATES[from as keyof typeof EXCHANGE_RATES]).length, 0
                            )
                        }, null, 2)
                    }]
                };

            default:
                throw new Error(`Unknown tool: ${name}`);
        }
    } catch (error) {
        return {
            content: [{
                type: "text",
                text: `Error: ${error instanceof Error ? error.message : error}`,
            }],
            isError: true
        };
    }
});

// Resource handlers
const PAGE_SIZE = 20;

server.setRequestHandler(ListResourcesRequestSchema, async (request) => {
    const cursor = request.params?.cursor;
    let startIndex = 0;

    if (cursor) {
        try {
            const decodedCursor = parseInt(atob(cursor), 10);
            if (!isNaN(decodedCursor)) {
                startIndex = decodedCursor;
            }
        } catch (e) {
            // Invalid cursor, start from beginning
        }
    }

    const endIndex = Math.min(startIndex + PAGE_SIZE, ALL_RESOURCES.length);
    const resources = ALL_RESOURCES.slice(startIndex, endIndex);

    let nextCursor: string | undefined;
    if (endIndex < ALL_RESOURCES.length) {
        nextCursor = btoa(endIndex.toString());
    }

    return {
        resources,
        nextCursor,
    };
});

server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => {
    return {
        resourceTemplates: [
            {
                uriTemplate: "books://book/{id}",
                name: "Book Resource",
                description: "Access individual books by ID",
            },
            {
                uriTemplate: "currency://exchange",
                name: "Currency Exchange",
                description: "Dynamic currency exchange service",
            },
        ],
    };
});

server.setRequestHandler(ReadResourceRequestSchema,  (request) => {
    const uri = request.params.uri;

    try {
        if (uri.startsWith("books://book/")) {
            const id = uri.split("/").pop();
            const bookIndex = parseInt(id ?? "", 10) - 1;

            if (bookIndex >= 0 && bookIndex < books.length) {
                const book = books[bookIndex];
                return {
                    contents: [{
                        uri,
                        mimeType: "application/json",
                        text: JSON.stringify({
                            id: bookIndex + 1,
                            title: book.Title,
                            authors: book.Authors,
                            year: book['Publish Date (Year)'],
                            category: book.Category.split(",").map((c: string) => c.trim()),
                        }, null, 2)
                    }],
                };
            } else {
                throw new Error(`Book with ID ${id} not found`);
            }
        }

        if (uri === "currency://exchange") {
            return {
                contents: [{
                    uri,
                    mimeType: "application/json",
                    text: JSON.stringify({
                        service: "Currency Exchange",
                        supportedCurrencies: Object.keys(EXCHANGE_RATES),
                        description: "Use the currency_exchange tool to convert between currencies",
                        example: {
                            from: "USD",
                            to: "EUR",
                            amount: 100
                        },
                        lastUpdated: new Date().toISOString()
                    }, null, 2)
                }],
            };
        }

        throw new Error(`Resource not found: ${uri}`);
    } catch (error) {
        throw new Error(`Error reading resource ${uri}: ${error instanceof Error ? error.message : error}`);
    }
});

async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);

    // Cleanup on exit
    process.on("SIGINT", async () => {
        await server.close();
        process.exit(0);
    });

    process.on("SIGTERM", async () => {
        await server.close();
        process.exit(0);
    });

    console.error("Vera AI MCP Server v1.0.0 running on stdio");
    console.error(`- ${books.length} books loaded`);
    console.error(`- ${Object.keys(EXCHANGE_RATES).length} currencies supported`);
}

main().catch((error) => {
    console.error("Fatal error in main():", error);
    process.exit(1);
});