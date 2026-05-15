import { useEffect, useMemo, useState } from 'react'
import {
  fetchAllCategories,
  flattenCategoriesFromResponse,
  type NormalizedProduct,
} from './api/categories'
import {
  addProductsToCategory,
  imageUrlForAddProduct,
  updateProduct,
} from './api/products'
import { getApiBaseUrl } from './api/client'

type Tab = 'products' | 'update' | 'add'

export default function App() {
  const [tab, setTab] = useState<Tab>('products')
  const [catalog, setCatalog] = useState<NormalizedProduct[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogErr, setCatalogErr] = useState<string | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<NormalizedProduct | null>(
    null,
  )
  const [search, setSearch] = useState('')

  const apiBase = getApiBaseUrl() || window.location.origin

  async function loadCategories() {
    setCatalogErr(null)
    setCatalogLoading(true)
    try {
      const raw = await fetchAllCategories()
      setCatalog(flattenCategoriesFromResponse(raw))
    } catch (err) {
      setCatalog([])
      setCatalogErr(err instanceof Error ? err.message : String(err))
    } finally {
      setCatalogLoading(false)
    }
  }

  useEffect(() => {
    void loadCategories()
  }, [])

  function onProductSelect(p: NormalizedProduct) {
    setSelectedProduct(p)
    setTab('update')
  }

  return (
    <div className="app">
      <header className="header">
        <h1 className="title">Shopkeeper</h1>
        <nav className="tabs tabs-3" aria-label="Primary">
          <button
            type="button"
            className={`tab ${tab === 'products' ? 'tab-active' : ''}`}
            onClick={() => setTab('products')}
          >
            Products
          </button>
          <button
            type="button"
            className={`tab ${tab === 'update' ? 'tab-active' : ''}`}
            onClick={() => setTab('update')}
          >
            Update
          </button>
          <button
            type="button"
            className={`tab ${tab === 'add' ? 'tab-active' : ''}`}
            onClick={() => setTab('add')}
          >
            Add
          </button>
        </nav>
      </header>

      <main className="main">
        {tab === 'products' && (
          <ProductCatalog
            catalog={catalog}
            loading={catalogLoading}
            error={catalogErr}
            search={search}
            onSearchChange={setSearch}
            selectedProductId={selectedProduct?.id ?? null}
            onRefresh={() => void loadCategories()}
            onSelect={onProductSelect}
          />
        )}
        {tab === 'update' && (
          <UpdateProductView
            apiBase={apiBase}
            product={selectedProduct}
            onUpdated={() => void loadCategories()}
            onGoToProducts={() => setTab('products')}
          />
        )}
        {tab === 'add' && (
          <AddProductView
            catalog={catalog}
            onAdded={() => void loadCategories()}
            onGoToProducts={() => setTab('products')}
          />
        )}
      </main>
    </div>
  )
}

function ProductCatalog(props: {
  catalog: NormalizedProduct[]
  loading: boolean
  error: string | null
  search: string
  onSearchChange: (v: string) => void
  selectedProductId: number | null
  onRefresh: () => void
  onSelect: (p: NormalizedProduct) => void
}) {
  const q = props.search.trim().toLowerCase()

  const catalogGroups = useMemo(() => {
    const filtered = q
      ? props.catalog.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.categoryLabel.toLowerCase().includes(q),
        )
      : props.catalog

    const map = new Map<
      number,
      { label: string; items: NormalizedProduct[] }
    >()
    for (const p of filtered) {
      let g = map.get(p.categoryId)
      if (!g) {
        g = { label: p.categoryLabel, items: [] }
        map.set(p.categoryId, g)
      }
      g.items.push(p)
    }
    return [...map.entries()]
      .sort(([a], [b]) => a - b)
      .map(([categoryId, g]) => ({
        categoryId,
        ...g,
        items: g.items.slice().sort((a, b) => a.name.localeCompare(b.name)),
      }))
  }, [props.catalog, q])

  const totalShown = catalogGroups.reduce((n, g) => n + g.items.length, 0)

  return (
    <section className="catalog-main" aria-labelledby="catalog-heading">
      <div className="catalog-main-head">
        <div>
          <h2 id="catalog-heading" className="catalog-title">
            All products
          </h2>
          <p className="catalog-sub">
            {props.loading
              ? 'Loading…'
              : `${totalShown} product${totalShown === 1 ? '' : 's'}`}
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={props.onRefresh}
          disabled={props.loading}
        >
          Refresh
        </button>
      </div>

      <input
        type="search"
        className="input search-input"
        placeholder="Search product or category…"
        value={props.search}
        onChange={(e) => props.onSearchChange(e.target.value)}
        aria-label="Search products"
      />

      {props.error && (
        <p className="msg err" role="alert">
          {props.error}
        </p>
      )}

      {props.loading && !props.error ? (
        <p className="catalog-hint">Fetching from /api/category/all…</p>
      ) : catalogGroups.length === 0 && !props.error ? (
        <p className="catalog-hint">
          {q ? 'No products match your search.' : 'No products returned.'}
        </p>
      ) : (
        <div className="catalog-sections">
          {catalogGroups.map((g) => (
            <section key={g.categoryId} className="cat-block">
              <h3 className="cat-name">
                {g.label}
                <span className="cat-id"> · {g.items.length} items</span>
              </h3>
              <ul className="product-grid">
                {g.items.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={`product-card ${props.selectedProductId === p.id ? 'product-card-selected' : ''}`}
                      onClick={() => props.onSelect(p)}
                    >
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt=""
                          className="product-thumb"
                          loading="lazy"
                        />
                      ) : (
                        <div className="product-thumb product-thumb-empty" />
                      )}
                      <span className="product-card-name">{p.name}</span>
                      <span className="product-card-price">₹{p.price}</span>
                      <span className="product-card-meta">
                        Stock {p.stockQuantity} · id {p.id}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <p className="catalog-foot">
        Tap a product to update price and stock.
      </p>
    </section>
  )
}

function UpdateProductView(props: {
  apiBase: string
  product: NormalizedProduct | null
  onUpdated: () => void
  onGoToProducts: () => void
}) {
  const [productId, setProductId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [available, setAvailable] = useState(true)
  const [unit, setUnit] = useState('kg')
  const [inventoryId, setInventoryId] = useState('')
  const [stockQuantity, setStockQuantity] = useState('0')
  const [reservedStock, setReservedStock] = useState('10')
  const [loading, setLoading] = useState(false)
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  )
  const [updateSuccess, setUpdateSuccess] = useState<{
    name: string
    id: number
  } | null>(null)

  useEffect(() => {
    if (!props.product) return
    const p = props.product
    setProductId(String(p.id))
    setName(p.name)
    setDescription(p.description)
    setPrice(String(p.price))
    setImageUrl(p.imageUrl)
    setAvailable(p.available)
    setUnit(p.unit || 'kg')
    setInventoryId(String(p.inventoryId || ''))
    setStockQuantity(String(p.stockQuantity))
    setReservedStock(String(p.reservedStock))
    setBanner(null)
    setUpdateSuccess(null)
  }, [props.product])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBanner(null)
    const id = Number(productId)
    if (!Number.isFinite(id) || id < 1) {
      setBanner({ type: 'err', text: 'Select a product from the Products tab first.' })
      return
    }
    const invId = Number(inventoryId)
    if (!Number.isFinite(invId)) {
      setBanner({ type: 'err', text: 'Enter a valid inventory id.' })
      return
    }
    const priceNum = Number(price)
    if (!Number.isFinite(priceNum)) {
      setBanner({ type: 'err', text: 'Enter a valid price.' })
      return
    }
    const stock = Number(stockQuantity)
    const reserved = Number(reservedStock)
    if (!Number.isFinite(stock) || !Number.isFinite(reserved)) {
      setBanner({ type: 'err', text: 'Stock fields must be numbers.' })
      return
    }
    setLoading(true)
    try {
      await updateProduct(id, {
        name: name.trim(),
        description: description.trim(),
        price: priceNum,
        imageUrl: imageUrl.trim(),
        available,
        unit: unit.trim() || 'kg',
        categoryDto: null,
        inventoryDto: {
          id: invId,
          productDto: null,
          stockQuantity: stock,
          reservedStock: reserved,
        },
      })
      setUpdateSuccess({ name: name.trim(), id })
      props.onUpdated()
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setLoading(false)
    }
  }

  if (updateSuccess) {
    return (
      <div className="card success-card" role="status">
        <div className="success-icon" aria-hidden>
          ✓
        </div>
        <h2 className="success-title">Product updated</h2>
        <p className="success-message">
          <strong>{updateSuccess.name}</strong> was saved successfully.
        </p>
        <p className="success-meta">Product id {updateSuccess.id}</p>
        <div className="success-cta-row">
          <button
            type="button"
            className="submit"
            onClick={props.onGoToProducts}
          >
            Back to products
          </button>
          <button
            type="button"
            className="btn-secondary success-cta-secondary"
            onClick={() => setUpdateSuccess(null)}
          >
            Update again
          </button>
        </div>
      </div>
    )
  }

  if (!props.product) {
    return (
      <div className="card empty-state">
        <p className="empty-title">No product selected</p>
        <p className="catalog-hint">
          Open the Products tab and tap a product to update price or stock.
        </p>
        <button type="button" className="submit" onClick={props.onGoToProducts}>
          Browse products
        </button>
      </div>
    )
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <div className="update-head">
        {props.product.imageUrl ? (
          <img
            src={props.product.imageUrl}
            alt=""
            className="update-thumb"
          />
        ) : null}
        <div>
          <p className="update-selected">{props.product.name}</p>
          <p className="endpoint">
            PUT {props.apiBase}/api/product/update/{productId || '{productId}'}
          </p>
        </div>
      </div>

      {banner && (
        <p className={banner.type === 'ok' ? 'msg ok' : 'msg err'} role="alert">
          {banner.text}
        </p>
      )}

      <Field label="Product id" htmlFor="u-pid">
        <input
          id="u-pid"
          name="productId"
          inputMode="numeric"
          className="input input-readonly"
          value={productId}
          readOnly
          aria-readonly="true"
          title="Product id cannot be changed"
        />
      </Field>
      <Field label="Name" htmlFor="u-name">
        <input
          id="u-name"
          name="name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field label="Description" htmlFor="u-desc">
        <textarea
          id="u-desc"
          name="description"
          className="input textarea"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field label="Price" htmlFor="u-price">
        <input
          id="u-price"
          name="price"
          inputMode="decimal"
          className="input"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </Field>
      <Field label="Image URL" htmlFor="u-img">
        <input
          id="u-img"
          name="imageUrl"
          type="url"
          autoComplete="off"
          className="input"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
        />
      </Field>
      <Field label="Unit" htmlFor="u-unit">
        <input
          id="u-unit"
          name="unit"
          className="input"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
        />
      </Field>
      <label className="check">
        <input
          type="checkbox"
          checked={available}
          onChange={(e) => setAvailable(e.target.checked)}
        />
        Available
      </label>
      <p className="section-label">inventoryDto</p>
      <Field label="Inventory id" htmlFor="u-iid">
        <input
          id="u-iid"
          name="inventoryId"
          inputMode="numeric"
          className="input input-readonly"
          value={inventoryId}
          readOnly
          aria-readonly="true"
          title="Inventory id cannot be changed"
        />
      </Field>
      <Field label="Stock quantity" htmlFor="u-stock">
        <input
          id="u-stock"
          name="stockQuantity"
          inputMode="numeric"
          className="input"
          value={stockQuantity}
          onChange={(e) => setStockQuantity(e.target.value)}
        />
      </Field>
      <Field label="Reserved stock" htmlFor="u-res">
        <input
          id="u-res"
          name="reservedStock"
          inputMode="numeric"
          className="input"
          value={reservedStock}
          onChange={(e) => setReservedStock(e.target.value)}
        />
      </Field>
      <button type="submit" className="submit" disabled={loading}>
        {loading ? 'Sending…' : 'Send update'}
      </button>
    </form>
  )
}

const DEFAULT_STOCK_QUANTITY = '500'

function AddProductView(props: {
  catalog: NormalizedProduct[]
  onAdded: () => void
  onGoToProducts: () => void
}) {
  const categories = useMemo(() => {
    const seen = new Map<number, string>()
    for (const p of props.catalog) {
      if (!seen.has(p.categoryId)) {
        seen.set(p.categoryId, p.categoryLabel)
      }
    }
    return [...seen.entries()].sort(([a], [b]) => a - b)
  }, [props.catalog])

  const [categoryId, setCategoryId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [available, setAvailable] = useState(true)
  const [stockQuantity, setStockQuantity] = useState(DEFAULT_STOCK_QUANTITY)
  const [reservedStock, setReservedStock] = useState('10')
  const [loading, setLoading] = useState(false)
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  )
  const [addSuccess, setAddSuccess] = useState<{ name: string } | null>(null)

  function resetAddForm() {
    setName('')
    setDescription('')
    setPrice('')
    setImageUrl('')
    setAvailable(true)
    setStockQuantity(DEFAULT_STOCK_QUANTITY)
    setReservedStock('10')
    setBanner(null)
    if (categories.length > 0) {
      setCategoryId(String(categories[0][0]))
    }
  }

  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      setCategoryId(String(categories[0][0]))
    }
  }, [categories, categoryId])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBanner(null)
    const cat = Number(categoryId)
    if (!Number.isFinite(cat) || cat < 1) {
      setBanner({ type: 'err', text: 'Select a category.' })
      return
    }
    const priceNum = Number(price)
    const stock = Number(stockQuantity)
    const reserved = Number(reservedStock)
    if (
      !name.trim() ||
      !Number.isFinite(priceNum) ||
      !Number.isFinite(stock) ||
      !Number.isFinite(reserved)
    ) {
      setBanner({ type: 'err', text: 'Fill name, price, and inventory numbers.' })
      return
    }
    setLoading(true)
    try {
      await addProductsToCategory({
        categoryId: cat,
        productsDto: [
          {
            name: name.trim(),
            description: description.trim(),
            price: priceNum,
            imageUrl: imageUrlForAddProduct(imageUrl),
            available,
            inventoryDto: { stockQuantity: stock, reservedStock: reserved },
          },
        ],
      })
      setAddSuccess({ name: name.trim() })
      props.onAdded()
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setLoading(false)
    }
  }

  if (addSuccess) {
    return (
      <div className="card success-card" role="status">
        <div className="success-icon" aria-hidden>
          ✓
        </div>
        <h2 className="success-title">Product added</h2>
        <p className="success-message">
          <strong>{addSuccess.name}</strong> was added to the category.
        </p>
        <div className="success-cta-row">
          <button
            type="button"
            className="submit"
            onClick={props.onGoToProducts}
          >
            Back to products
          </button>
          <button
            type="button"
            className="btn-secondary success-cta-secondary"
            onClick={() => {
              setAddSuccess(null)
              resetAddForm()
            }}
          >
            Add another product
          </button>
        </div>
      </div>
    )
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <p className="endpoint">POST /api/category/add-products</p>
      {banner && (
        <p className={banner.type === 'ok' ? 'msg ok' : 'msg err'} role="alert">
          {banner.text}
        </p>
      )}
      <Field label="Category" htmlFor="a-cat">
        <select
          id="a-cat"
          name="categoryId"
          className="input"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          {categories.length === 0 ? (
            <option value="">Loading categories…</option>
          ) : (
            categories.map(([id, label]) => (
              <option key={id} value={id}>
                {label} (#{id})
              </option>
            ))
          )}
        </select>
      </Field>
      <Field label="Name" htmlFor="a-name">
        <input
          id="a-name"
          name="name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field label="Description" htmlFor="a-desc">
        <textarea
          id="a-desc"
          name="description"
          className="input textarea"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field label="Price" htmlFor="a-price">
        <input
          id="a-price"
          name="price"
          inputMode="decimal"
          className="input"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </Field>
      <Field label="Image URL (optional)" htmlFor="a-img">
        <input
          id="a-img"
          name="imageUrl"
          type="text"
          autoComplete="off"
          className="input"
          value={imageUrl}
          placeholder="Leave empty if no image"
          onChange={(e) => setImageUrl(e.target.value)}
        />
      </Field>
      <label className="check">
        <input
          type="checkbox"
          checked={available}
          onChange={(e) => setAvailable(e.target.checked)}
        />
        Available
      </label>
      <p className="section-label">inventoryDto</p>
      <Field label="Stock quantity" htmlFor="a-stock">
        <input
          id="a-stock"
          name="stockQuantity"
          inputMode="numeric"
          className="input"
          value={stockQuantity}
          onChange={(e) => setStockQuantity(e.target.value)}
        />
      </Field>
      <Field label="Reserved stock" htmlFor="a-res">
        <input
          id="a-res"
          name="reservedStock"
          inputMode="numeric"
          className="input"
          value={reservedStock}
          onChange={(e) => setReservedStock(e.target.value)}
        />
      </Field>
      <button type="submit" className="submit" disabled={loading}>
        {loading ? 'Sending…' : 'Add product'}
      </button>
    </form>
  )
}

function Field(props: {
  label: string
  htmlFor: string
  children: React.ReactNode
}) {
  return (
    <div className="field">
      <label className="label" htmlFor={props.htmlFor}>
        {props.label}
      </label>
      {props.children}
    </div>
  )
}
