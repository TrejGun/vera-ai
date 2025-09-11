# Vera-AI

## Installation

### Clone the repo
```shell
git clone git@github.com:TrejGun/vera-ai.git
```

### Configure Claude
```shell
cd cd ~/Library/Application\ Support/Claude
nano claude_desktop_config.json
```

add `vera-ai` to `mcpServers` section to make it look like this
```json
{
  "mcpServers": {
    "vera-ai": {
      "command": "npx",
      "args": [
        "-y",
        "/path/to/repo/vera-ai"
      ]
    }
  }
}
```

Do not forget to reload MCP configuration in Claude

## API Reference

### Tools

#### `search_books`
Search and filter books by various criteria with pagination support.

**Parameters**:
- `category` (string, optional): Filter by category
- `year` (string/number, optional): Filter by publication year
- `author` (string, optional): Filter by author name (partial match)
- `title` (string, optional): Search by title (partial match)
- `limit` (number, optional): Maximum results to return (default: 10)
- `offset` (number, optional): Number of results to skip (default: 0)

**Example Request**:
```json
{
  "genre": "Fiction",
  "year": 2020,
  "limit": 5,
  "offset": 0
}
```

**Example Response**:
```json
{
  "books": [...],
  "totalCount": 150,
  "limit": 5,
  "offset": 0,
  "hasMore": true
}
```

#### `currency_exchange`
Convert currency amounts using current exchange rates.

**Parameters** (all required):
- `from` (string): Source currency code (e.g., "USD", "EUR")
- `to` (string): Target currency code (e.g., "USD", "EUR")
- `amount` (number): Amount to convert (must be positive)

**Example Request**:
```json
{
  "from": "USD",
  "to": "EUR",
  "amount": 100
}
```

**Example Response**:
```json
{
  "from": "USD",
  "to": "EUR",
  "amount": 100,
  "convertedAmount": 85.00,
  "rate": 0.85,
  "timestamp": "2025-09-10T12:00:00.000Z"
}
```

#### `get_supported_currencies`
Get list of all supported currencies for exchange.

**Parameters**: None

**Example Response**:
```json
{
  "supportedCurrencies": ["USD", "EUR", "GBP", "JPY", ...],
  "totalPairs": 112
}
```

### Resources

#### Books Resources
- **URI Pattern**: `books://book/{id}`
- **Description**: Individual book resources accessible by ID
- **Example**: `books://book/1` returns the first book's detailed information

#### Currency Exchange Resource
- **URI**: `currency://exchange`
- **Description**: Provides information about the currency exchange service
- **Returns**: Service metadata, supported currencies, and usage examples

### Resource Templates

The server exposes the following resource templates for discovery:

1. **Book Resource Template**: `books://book/{id}`
2. **Currency Exchange Template**: `currency://exchange`

## Design choices and tradeoffs

### **Data Storage Strategy**
**Choice**: In-memory storage with hardcoded exchange rates
- **✅ Pros**: Fast access, no database dependencies, simple deployment
- **❌ Cons**: Data lost on restart, not scalable, rates become stale
- **Alternative**: External APIs (live rates) or database storage would be more realistic but add complexity and dependencies

### **Pagination Approach**
**Choice**: Dual pagination system - cursor-based for resources, offset-based for tools
- **✅ Pros**: Cursor pagination prevents data duplication during concurrent changes; offset is simpler for filtered results
- **❌ Cons**: Inconsistent patterns across the API, offset can miss items if data changes
- **Tradeoff**: Chose simplicity for search results over perfect consistency

### **Error Handling Philosophy**
**Choice**: Fail fast with descriptive error messages
- **✅ Pros**: Clear debugging, prevents cascading failures, good developer experience
- **❌ Cons**: Less graceful degradation, could expose internal structure
- **Alternative**: Silent failures with defaults would be more resilient but harder to debug

### **Currency Rate Structure**
**Choice**: Bidirectional rate matrix (USD→EUR and EUR→USD stored separately)
- **✅ Pros**: Fast lookups, no computation needed, handles asymmetric spreads
- **❌ Cons**: Data duplication, potential inconsistencies, larger memory footprint
- **Alternative**: Base currency approach (all rates via USD) would be more compact but require chained conversions

### **Resource URI Design**
**Choice**: Descriptive schemes (`books://book/1`, `currency://exchange`)
- **✅ Pros**: Self-documenting, clear resource separation, extensible
- **❌ Cons**: Non-standard schemes, could conflict with real protocols
- **Alternative**: HTTP-style URIs would be more conventional but less semantically meaningful

### **Book Filtering Implementation**
**Choice**: Client-side filtering with case-insensitive substring matching
- **✅ Pros**: Simple to implement, works with any dataset size in demo
- **❌ Cons**: Poor performance on large datasets, limited query capabilities, no fuzzy matching
- **Alternative**: Full-text search engine would be more powerful but massive overkill for this scope

### **Tool vs Resource Boundary**
**Choice**: Tools for operations (search, convert), Resources for raw data access
- **✅ Pros**: Clear separation of concerns, follows MCP patterns, intuitive for clients
- **❌ Cons**: Some overlap in functionality, clients need to understand both paradigms
- **Philosophy**: Tools = "do something", Resources = "get something"

### **Scalability Tradeoffs**
- Chose **simplicity over scalability** - appropriate for demo/assignment context
- Real production system would need database, caching, rate limiting, and external API integration
- Current design prioritizes **readability and educational value** over enterprise concerns

The overall philosophy was **"demo-first"** - making architectural choices that showcase MCP capabilities clearly rather than building a production-ready financial service.