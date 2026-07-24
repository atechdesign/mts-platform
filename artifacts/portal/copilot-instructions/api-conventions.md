# API Conventions - MTS Exporter Frontend

> **Note for GitHub Copilot**: This document defines REST API patterns, endpoint conventions, and API security requirements. Reference this when generating API routes, service methods, or API-related code.

## RESTful URL Structure

### Base Pattern
```
/api/<resource>/<identifier>/<sub-resource>

Examples:
/api/exports/123
/api/exports/123/logs
/api/data-sources/456/exports
/api/templates/789/exports
```

### HTTP Methods & Endpoints

#### Collections (Always Plural)
```
GET    /api/exports            # List all exports with pagination
POST   /api/exports            # Create a new export job
GET    /api/exports/[id]       # Get specific export by ID
PUT    /api/exports/[id]       # Replace entire export configuration
PATCH  /api/exports/[id]       # Partial update export
DELETE /api/exports/[id]       # Delete export (soft delete)
```

#### Nested Resources
```
GET    /api/exports/[id]/logs             # List logs for an export
POST   /api/exports/[id]/logs             # Create log entry for export
GET    /api/exports/[id]/logs/[logId]     # Get specific log entry
PATCH  /api/exports/[id]/logs/[logId]     # Update log entry
DELETE /api/exports/[id]/logs/[logId]     # Delete log entry

GET    /api/data-sources/[id]/exports     # List exports from data source
GET    /api/templates/[id]/exports        # List exports using template
GET    /api/users/[id]/exports            # List exports by user
```

#### Actions/Operations
Use verbs for non-CRUD operations:
```
POST   /api/exports/[id]/start            # Start export process
POST   /api/exports/[id]/pause            # Pause export process
POST   /api/exports/[id]/resume           # Resume paused export
POST   /api/exports/[id]/cancel           # Cancel export process
GET    /api/exports/[id]/download         # Download export file
POST   /api/exports/[id]/retry            # Retry failed export

POST   /api/data-sources/[id]/test        # Test data source connection
POST   /api/data-sources/[id]/preview     # Preview data from source
POST   /api/templates/[id]/validate       # Validate template configuration

GET    /api/search                        # Search across exports/templates
GET    /api/dashboard/stats               # Get dashboard statistics
GET    /api/system/health                 # Get system health status
```

## Next.js App Router File Structure

### Route Organization
```
app/api/
├── exports/
│   ├── route.ts                     # GET /api/exports, POST /api/exports
│   ├── [id]/
│   │   ├── route.ts                 # GET/PATCH/DELETE /api/exports/[id]
│   │   ├── logs/
│   │   │   ├── route.ts             # GET/POST /api/exports/[id]/logs
│   │   │   └── [logId]/
│   │   │       └── route.ts         # GET/PATCH/DELETE /api/exports/[id]/logs/[logId]
│   │   ├── start/
│   │   │   └── route.ts             # POST /api/exports/[id]/start
│   │   ├── cancel/
│   │   │   └── route.ts             # POST /api/exports/[id]/cancel
│   │   ├── download/
│   │   │   └── route.ts             # GET /api/exports/[id]/download
│   │   └── retry/
│   │       └── route.ts             # POST /api/exports/[id]/retry
├── data-sources/
│   ├── route.ts                     # GET /api/data-sources, POST /api/data-sources
│   └── [id]/
│       ├── route.ts                 # GET/PATCH/DELETE /api/data-sources/[id]
│       ├── test/
│       │   └── route.ts             # POST /api/data-sources/[id]/test
│       ├── preview/
│       │   └── route.ts             # POST /api/data-sources/[id]/preview
│       └── exports/
│           └── route.ts             # GET /api/data-sources/[id]/exports
├── templates/
│   ├── route.ts                     # GET /api/templates, POST /api/templates
│   └── [id]/
│       ├── route.ts                 # GET/PATCH/DELETE /api/templates/[id]
│       ├── validate/
│       │   └── route.ts             # POST /api/templates/[id]/validate
│       └── exports/
│           └── route.ts             # GET /api/templates/[id]/exports
├── history/
│   ├── route.ts                     # GET /api/history
│   └── [id]/
│       └── route.ts                 # GET /api/history/[id]
├── users/
│   ├── route.ts                     # GET /api/users (admin only)
│   ├── [id]/
│   │   ├── route.ts                 # GET/PATCH /api/users/[id]
│   │   ├── exports/
│   │   │   └── route.ts             # GET /api/users/[id]/exports
│   │   └── profile/
│   │       └── route.ts             # GET/PATCH /api/users/[id]/profile
│   └── me/
│       └── route.ts                 # GET/PATCH /api/users/me
├── search/
│   └── route.ts                     # GET /api/search
├── dashboard/
│   └── stats/
│       └── route.ts                 # GET /api/dashboard/stats
├── system/
│   └── health/
│       └── route.ts                 # GET /api/system/health
├── auth/
│   └── [...nextauth]/
│       └── route.ts                 # NextAuth.js endpoints
└── webhooks/
    ├── export-complete/
    │   └── route.ts                 # POST /api/webhooks/export-complete
    └── data-source-update/
        └── route.ts                 # POST /api/webhooks/data-source-update
```

## MANDATORY Soft Limits (Security & Performance)

### Critical Requirements
**ALL collection endpoints MUST implement these constraints to prevent:**
- **DoS attacks** through large requests
- **Performance degradation** from expensive queries
- **Resource exhaustion** on database and server
- **Poor user experience** from slow responses

### Required Constraints
```typescript
const PAGINATION_CONSTRAINTS = {
  DEFAULT_LIMIT: 20,      // Default items per page
  MAX_LIMIT: 100,         // Soft limit - never exceed
  MIN_LIMIT: 1,           // Minimum items per page
  MAX_PAGE: 10000,        // Prevent excessive offset queries
  MAX_SEARCH_LENGTH: 100, // Limit search query length
  QUERY_TIMEOUT: 30000,   // 30 second query timeout
  MAX_INCLUDE_DEPTH: 3,   // Maximum relation inclusion depth
};

// Rate limiting per endpoint type
const RATE_LIMITS = {
  READ: { windowMs: 15 * 60 * 1000, max: 1000 },    // 1000 reads per 15min
  WRITE: { windowMs: 15 * 60 * 1000, max: 100 },    // 100 writes per 15min
  SEARCH: { windowMs: 15 * 60 * 1000, max: 200 },   // 200 searches per 15min
};
```

### Implementation Example
```typescript
// app/api/exports/route.ts
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  
  // Apply mandatory constraints
  const page = Math.max(1, Math.min(
    PAGINATION_CONSTRAINTS.MAX_PAGE,
    parseInt(searchParams.get('page') || '1')
  ));
  
  const requestedLimit = parseInt(searchParams.get('limit') || '20');
  const limit = Math.min(
    Math.max(PAGINATION_CONSTRAINTS.MIN_LIMIT, requestedLimit),
    PAGINATION_CONSTRAINTS.MAX_LIMIT
  );
  
  const offset = (page - 1) * limit;
  
  // Validate and sanitize search query
  let searchQuery = searchParams.get('search') || '';
  if (searchQuery.length > PAGINATION_CONSTRAINTS.MAX_SEARCH_LENGTH) {
    searchQuery = searchQuery.substring(0, PAGINATION_CONSTRAINTS.MAX_SEARCH_LENGTH);
  }
  
  // Validate sort field to prevent SQL injection
  const sortBy = searchParams.get('sort_by') || 'createdAt';
  const allowedSortFields = ['createdAt', 'updatedAt', 'title', 'publishedAt', 'viewCount'];
  const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
  
  const order = (searchParams.get('order') || 'desc') as 'asc' | 'desc';
  
  try {
    // Execute query with timeout
    const queryPromise = Promise.all([
      prisma.export.findMany({
        skip: offset,
        take: limit,
        where: searchQuery ? {
          OR: [
            { name: { contains: searchQuery, mode: 'insensitive' } },
            { description: { contains: searchQuery, mode: 'insensitive' } },
          ]
        } : undefined,
        orderBy: { [safeSortBy]: order },
        select: {
          id: true,
          name: true,
          description: true,
          status: true,
          format: true,
          createdAt: true,
          updatedAt: true,
          startedAt: true,
          completedAt: true,
          progress: true,
          fileSize: true,
          recordCount: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          template: {
            select: {
              id: true,
              name: true,
              format: true
            }
          },
          dataSource: {
            select: {
              id: true,
              name: true,
              type: true
            }
          },
          _count: {
            select: {
              logs: true
            }
          }
        }
      }),
      prisma.export.count({
        where: searchQuery ? {
          OR: [
            { name: { contains: searchQuery, mode: 'insensitive' } },
            { description: { contains: searchQuery, mode: 'insensitive' } },
          ]
        } : undefined,
      })
    ]);
    
    // Apply timeout
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Query timeout')), PAGINATION_CONSTRAINTS.QUERY_TIMEOUT);
    });
    
    const [data, total] = await Promise.race([queryPromise, timeoutPromise]) as [any[], number];
    
    const totalPages = Math.ceil(total / limit);
    
    return NextResponse.json({
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
        nextPage: page < totalPages ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
        // Security & Performance Metadata
        limitCapped: requestedLimit > PAGINATION_CONSTRAINTS.MAX_LIMIT,
        maxLimitAllowed: PAGINATION_CONSTRAINTS.MAX_LIMIT,
        defaultLimit: PAGINATION_CONSTRAINTS.DEFAULT_LIMIT
      },
      meta: {
        requestTime: new Date().toISOString(),
        resultsCount: data.length,
        searchQuery: searchQuery || null,
        sortBy: safeSortBy,
        sortOrder: order
      }
    });
    
  } catch (error) {
    console.error('Posts API Error:', error);
    
    if (error.message === 'Query timeout') {
      return NextResponse.json(
        { 
          error: 'Request timeout',
          code: 'QUERY_TIMEOUT',
          details: {
            timeoutMs: PAGINATION_CONSTRAINTS.QUERY_TIMEOUT,
            suggestion: 'Reduce query complexity or add more specific filters'
          }
        },
        { status: 408 }
      );
    }
    
    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
```

## Query Parameters

### Standard Parameters
```typescript
// Pagination (MANDATORY for all collection endpoints)
page: number        // Page number (1-based, default: 1, max: 10000)
limit: number       // Items per page (default: 20, max: 100)
offset: number      // Skip N items (alternative to page-based)

// Sorting
sort_by: string     // Field to sort by (validated against whitelist)
order: 'asc'|'desc' // Sort direction (default: 'desc')

// Filtering
status: string      // Filter by status
category: string    // Filter by category slug
tag: string         // Filter by tag slug
search: string      // Search query (max 100 characters)
author: string      // Filter by author ID

// Date filtering
created_after: string   // ISO date string
created_before: string  // ISO date string
published_after: string // ISO date string
published_before: string// ISO date string

// Inclusion (Limited to prevent N+1 queries)
include: string[]   // Include relations (max 3 relations)
fields: string[]    // Select specific fields (recommended)
```

### Example Queries
```
# Basic pagination
GET /api/posts?page=2&limit=50

# Search with filters
GET /api/posts?search=nextjs&category=technology&status=published&limit=25

# Sorting
GET /api/posts?sort_by=publishedAt&order=asc&limit=10

# Date range
GET /api/posts?published_after=2024-01-01&published_before=2024-12-31

# Include relations (limited)
GET /api/posts?include=author,category,tags&limit=20

# Select specific fields
GET /api/posts?fields=id,title,slug,publishedAt&limit=50
```

## Response Format Standards

### Success Response Structure
```typescript
// Single resource
interface SingleResourceResponse<T> {
  data: T;
  meta?: {
    requestTime: string;
    version?: string;
  };
}

// Collection response
interface CollectionResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    nextPage: number | null;
    prevPage: number | null;
    // Security metadata
    limitCapped: boolean;
    maxLimitAllowed: number;
    defaultLimit: number;
  };
  meta: {
    requestTime: string;
    resultsCount: number;
    queryTime?: string;
    searchQuery?: string | null;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  };
}

// Action response
interface ActionResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  meta?: {
    requestTime: string;
    actionType: string;
  };
}
```

### Error Response Structure
```typescript
interface ErrorResponse {
  error: string;
  code: string;
  details?: Record<string, any>;
  timestamp: string;
  path: string;
  method: string;
}

// Validation errors
interface ValidationErrorResponse extends ErrorResponse {
  code: 'VALIDATION_ERROR';
  errors: Array<{
    field: string;
    message: string;
    code: string;
    value?: any;
  }>;
}

// Rate limit errors
interface RateLimitErrorResponse extends ErrorResponse {
  code: 'RATE_LIMIT_EXCEEDED';
  details: {
    retryAfter: number;
    limit: number;
    window: string;
    remaining: number;
  };
}
```

### Example Responses
```typescript
// Success - Single post
{
  "data": {
    "id": "clp123abc",
    "title": "Getting Started with Next.js 15",
    "slug": "getting-started-nextjs-15",
    "content": "...",
    "publishedAt": "2024-01-15T10:30:00Z",
    "author": {
      "id": "usr456def",
      "name": "John Doe",
      "avatar": "/avatars/john.jpg"
    }
  },
  "meta": {
    "requestTime": "2024-01-15T12:00:00Z"
  }
}

// Success - Post collection
{
  "data": [
    {
      "id": "clp123abc",
      "title": "Getting Started with Next.js 15",
      "slug": "getting-started-nextjs-15",
      "excerpt": "Learn the basics...",
      "publishedAt": "2024-01-15T10:30:00Z",
      "viewCount": 1250,
      "author": {
        "id": "usr456def",
        "name": "John Doe",
        "avatar": "/avatars/john.jpg"
      },
      "_count": {
        "comments": 15,
        "likes": 42
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 156,
    "totalPages": 8,
    "hasNextPage": true,
    "hasPreviousPage": false,
    "nextPage": 2,
    "prevPage": null,
    "limitCapped": false,
    "maxLimitAllowed": 100,
    "defaultLimit": 20
  },
  "meta": {
    "requestTime": "2024-01-15T12:00:00Z",
    "resultsCount": 20,
    "queryTime": "45ms",
    "sortBy": "publishedAt",
    "sortOrder": "desc"
  }
}

// Error - Validation failed
{
  "error": "Validation failed",
  "code": "VALIDATION_ERROR",
  "timestamp": "2024-01-15T12:00:00Z",
  "path": "/api/posts",
  "method": "POST",
  "errors": [
    {
      "field": "title",
      "message": "Title is required and must be between 1 and 200 characters",
      "code": "REQUIRED_FIELD",
      "value": ""
    },
    {
      "field": "limit",
      "message": "Limit must be between 1 and 100",
      "code": "INVALID_RANGE",
      "value": 500
    }
  ]
}
```

## Status Codes

### Success Codes
- `200 OK` - Successful GET, PUT, PATCH requests
- `201 Created` - Successful POST creating new resource
- `204 No Content` - Successful DELETE or action with no response body
- `206 Partial Content` - Partial data returned (rare)

### Client Error Codes
- `400 Bad Request` - Invalid request data or parameters
- `401 Unauthorized` - Authentication required
- `403 Forbidden` - Authenticated but not authorized for this resource
- `404 Not Found` - Resource doesn't exist
- `409 Conflict` - Conflict with current resource state (e.g., duplicate slug)
- `422 Unprocessable Entity` - Validation failed
- `429 Too Many Requests` - Rate limit exceeded

### Server Error Codes
- `500 Internal Server Error` - General server error
- `502 Bad Gateway` - External service error
- `503 Service Unavailable` - Service temporarily down
- `504 Gateway Timeout` - External service timeout

## Authentication & Authorization

### API Route Protection
```typescript
// Middleware for authentication
async function requireAuth(request: NextRequest): Promise<NextResponse | null> {
  const session = await getServerSession(authOptions);
  
  if (!session?.user) {
    return NextResponse.json(
      { 
        error: 'Authentication required',
        code: 'AUTH_REQUIRED',
        timestamp: new Date().toISOString(),
        path: request.nextUrl.pathname,
        method: request.method
      },
      { status: 401 }
    );
  }
  
  return null;
}

// Middleware for authorization
async function requireRole(
  request: NextRequest, 
  allowedRoles: string[]
): Promise<NextResponse | null> {
  const session = await getServerSession(authOptions);
  
  if (!session?.user) {
    return NextResponse.json(
      { error: 'Authentication required', code: 'AUTH_REQUIRED' },
      { status: 401 }
    );
  }
  
  if (!allowedRoles.includes(session.user.role)) {
    return NextResponse.json(
      { 
        error: 'Insufficient permissions',
        code: 'INSUFFICIENT_PERMISSIONS',
        details: {
          required: allowedRoles,
          current: session.user.role
        }
      },
      { status: 403 }
    );
  }
  
  return null;
}

// Usage in API routes
export async function POST(request: NextRequest) {
  // Check authentication
  const authError = await requireAuth(request);
  if (authError) return authError;
  
  // Check authorization for admin actions
  const roleError = await requireRole(request, ['admin', 'editor']);
  if (roleError) return roleError;
  
  // Continue with business logic
}
```

## Rate Limiting

### Implementation
```typescript
// lib/rateLimit.ts
import { NextRequest, NextResponse } from 'next/server';

interface RateLimitConfig {
  windowMs: number;
  max: number;
  message?: string;
  keyGenerator?: (request: NextRequest) => string;
}

const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

export function rateLimit(config: RateLimitConfig) {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    const key = config.keyGenerator?.(request) || 
      request.ip || 
      request.headers.get('x-forwarded-for') || 
      'anonymous';
    
    const now = Date.now();
    const windowStart = now - config.windowMs;
    
    // Clean old entries
    for (const [k, v] of rateLimitStore.entries()) {
      if (v.resetTime < now) {
        rateLimitStore.delete(k);
      }
    }
    
    const current = rateLimitStore.get(key);
    
    if (!current || current.resetTime < now) {
      rateLimitStore.set(key, { count: 1, resetTime: now + config.windowMs });
      return null;
    }
    
    if (current.count >= config.max) {
      return NextResponse.json(
        {
          error: config.message || 'Too many requests',
          code: 'RATE_LIMIT_EXCEEDED',
          details: {
            retryAfter: Math.ceil((current.resetTime - now) / 1000),
            limit: config.max,
            window: `${config.windowMs / 1000}s`,
            remaining: 0
          }
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': config.max.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': current.resetTime.toString(),
            'Retry-After': Math.ceil((current.resetTime - now) / 1000).toString()
          }
        }
      );
    }
    
    current.count++;
    return null;
  };
}

// Usage
const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many API requests, please try again later'
});

export async function GET(request: NextRequest) {
  const rateLimitError = await apiRateLimit(request);
  if (rateLimitError) return rateLimitError;
  
  // Continue with API logic
}
```

## API Documentation Standards

### OpenAPI/Swagger Integration
```typescript
// Generate API documentation
export const apiDocumentation = {
  openapi: '3.0.0',
  info: {
    title: 'Sample Blog API',
    version: '1.0.0',
    description: 'RESTful API for Sample Blog platform'
  },
  paths: {
    '/api/posts': {
      get: {
        summary: 'List posts',
        parameters: [
          {
            name: 'page',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 10000, default: 1 }
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 }
          }
        ],
        responses: {
          '200': {
            description: 'Success',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PostCollectionResponse' }
              }
            }
          }
        }
      }
    }
  }
};
```

Remember: Consistency is key. Follow these conventions across all API endpoints to ensure a predictable and developer-friendly API experience.
