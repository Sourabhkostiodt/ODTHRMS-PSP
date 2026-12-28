# Documentation

The full application guide is [hrms-guide.html](hrms-guide.html). With the dev server running it is also at `/docs`.

It includes:

- Application flow diagrams
- UI hierarchy and which screen calls which API
- Role rank, home page, and sidebar
- Which role can open which page
- Module permission matrix
- API hierarchy
- API method, caller, request payload, and response

Role and page tables are generated from the live permission code. The rebuild fails if a live API route is missing from [api-contracts.mjs](api-contracts.mjs). Rebuild after a permission, page, or route change:

```bash
npm run docs
```

Shorter notes: [payroll.md](payroll.md), [companies-and-roles.md](companies-and-roles.md).
