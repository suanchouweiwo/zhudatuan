import React, { useState } from 'react';
import {
  Package,
  Plus,
  Edit3,
  Layers,
  AlertTriangle,
  CheckCircle,
  Eye,
  Trash2,
  Tag,
  DollarSign,
  Boxes,
} from 'lucide-react';
import { DataTable, Column } from '../design-system/components/DataTable';
import { Toolbar } from '../design-system/components/Toolbar';
import { StatusBadge } from '../design-system/components/StatusBadge';
import { Button } from '../design-system/components/Button';
import { Drawer } from '../design-system/components/Drawer';
import { Input } from '../design-system/components/Input';
import { Select } from '../design-system/components/Select';
import { MOCK_PRODUCTS, ProductRecord } from '../mock/data';
import { useToast } from '../design-system/components/Toast';

export const ProductsPage: React.FC<{ density: 'comfortable' | 'compact' }> = ({ density }) => {
  const { success, warning, info } = useToast();
  const [data, setData] = useState<ProductRecord[]>(MOCK_PRODUCTS);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const filteredData = data.filter((item) => {
    const matchSearch =
      !search ||
      item.title.includes(search) ||
      item.spuCode.includes(search) ||
      item.brand.includes(search);
    const matchCat = selectedCategory === 'ALL' || item.category.includes(selectedCategory);
    const matchStatus = selectedStatus === 'ALL' || item.status === selectedStatus;
    return matchSearch && matchCat && matchStatus;
  });

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      success('商品列表同步完毕', '当前SPU总数: ' + data.length);
    }, 400);
  };

  const handleSaveProduct = () => {
    if (!editingProduct) return;
    setData((prev) => prev.map((p) => (p.id === editingProduct.id ? editingProduct : p)));
    success(`商品 [${editingProduct.title.slice(0, 15)}...] 已更新`, 'SKU库存与价格已广播至各分销节点');
    setEditingProduct(null);
  };

  const handleToggleStatus = (prod: ProductRecord) => {
    const nextStatus = prod.status === '在售' ? '已下架' : '在售';
    setData((prev) => prev.map((p) => (p.id === prod.id ? { ...p, status: nextStatus } : p)));
    if (nextStatus === '在售') {
      success(`商品已上架`, '前台商城及渠道接口可立即下单');
    } else {
      warning(`商品已下架`, '已停止销售，保留既有未履约订单');
    }
  };

  const columns: Column<ProductRecord>[] = [
    {
      key: 'spuCode',
      title: '商品主图 / SPU 编码',
      width: 220,
      render: (record) => (
        <div className="flex items-center gap-3">
          {/* 商品主图占位符 (严格遵循无损尺寸与回退) */}
          <div className="w-10 h-10 bg-[var(--console-subtle)] border border-[var(--console-border-strong)] rounded-[2px] flex items-center justify-center text-[var(--console-brand)] shrink-0 font-mono text-[10px] font-bold">
            SPU
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-xs font-semibold text-[var(--console-brand)]">
              {record.spuCode}
            </span>
            <span className="text-[11px] text-[var(--console-text-muted)]">{record.brand}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'title',
      title: '商品标题 / 业务类目',
      render: (record) => (
        <div className="flex flex-col max-w-md">
          <span className="font-medium text-[var(--console-text)] truncate" title={record.title}>
            {record.title}
          </span>
          <span className="text-[11px] text-[var(--console-text-muted)]">{record.category}</span>
        </div>
      ),
    },
    {
      key: 'basePrice',
      title: '售价 / 划线价',
      align: 'right',
      sortable: true,
      render: (record) => (
        <div className="flex flex-col items-end">
          <span className="font-mono tabular-nums text-xs font-semibold text-[var(--console-text)]">
            ￥{record.basePrice.toFixed(2)}
          </span>
          <span className="font-mono tabular-nums text-[11px] text-[var(--console-text-muted)] line-through">
            ￥{record.marketPrice.toFixed(2)}
          </span>
        </div>
      ),
    },
    {
      key: 'totalStock',
      title: '实物库存 / 虚拟库存',
      align: 'right',
      render: (record) => (
        <div className="flex flex-col items-end">
          <span
            className={`font-mono tabular-nums text-xs font-semibold ${
              record.totalStock < 100 ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-text)]'
            }`}
          >
            {record.totalStock} 件
          </span>
          <span className="text-[11px] text-[var(--console-text-muted)] font-mono tabular-nums">
            配额: {record.virtualStock}
          </span>
        </div>
      ),
    },
    {
      key: 'salesVolume',
      title: '累计销量',
      align: 'right',
      sortable: true,
      render: (record) => (
        <span className="font-mono tabular-nums text-xs text-[var(--console-text-secondary)]">
          {record.salesVolume}
        </span>
      ),
    },
    {
      key: 'status',
      title: '上下架状态',
      render: (record) => {
        const statusMap: Record<string, 'success' | 'warning' | 'error' | 'neutral'> = {
          在售: 'success',
          预售中: 'neutral',
          缺货预警: 'warning',
          已下架: 'error',
        };
        return <StatusBadge variant={statusMap[record.status] || 'neutral'} label={record.status} />;
      },
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (record) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setEditingProduct({ ...record })}
            className="text-xs font-medium text-[var(--console-accent)] hover:underline cursor-pointer px-1 py-0.5"
          >
            编辑SKU
          </button>
          <button
            onClick={() => handleToggleStatus(record)}
            className={`text-xs font-medium hover:underline cursor-pointer px-1 py-0.5 ${
              record.status === '在售' ? 'text-[var(--console-danger-text)]' : 'text-[var(--console-success-text)]'
            }`}
          >
            {record.status === '在售' ? '下架' : '上架'}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* 统一工具栏 */}
      <Toolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="检索商品名称、SPU编号、品牌..."
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        filters={
          <>
            <div className="w-36">
              <Select
                size="sm"
                value={selectedCategory}
                onChange={setSelectedCategory}
                options={[
                  { value: 'ALL', label: '所有类目' },
                  { value: '茗茶滋补', label: '茗茶滋补' },
                  { value: '生鲜食品', label: '生鲜食品' },
                  { value: '家居家纺', label: '家居家纺' },
                  { value: '个护家电', label: '个护家电' },
                ]}
              />
            </div>
            <div className="w-32">
              <Select
                size="sm"
                value={selectedStatus}
                onChange={setSelectedStatus}
                options={[
                  { value: 'ALL', label: '所有状态' },
                  { value: '在售', label: '在售' },
                  { value: '缺货预警', label: '缺货预警' },
                  { value: '已下架', label: '已下架' },
                ]}
              />
            </div>
          </>
        }
        actions={
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              const newProd: ProductRecord = {
                id: `prod-${Date.now()}`,
                spuCode: `SPU-ZDT-2026-${data.length + 1}`,
                title: '【新建演示商品】主打严选规格新品',
                category: '生鲜食品 / 绿色农特',
                brand: '主打严选',
                coverImage: 'placeholder',
                basePrice: 99.0,
                marketPrice: 159.0,
                totalStock: 500,
                virtualStock: 1000,
                salesVolume: 0,
                status: '在售',
                skus: [
                  {
                    skuId: `SKU-NEW-A`,
                    spec: '标准通用规格 1件装',
                    price: 99.0,
                    stock: 500,
                    barcode: '69720499001',
                  },
                ],
                updatedAt: '刚刚',
              };
              setData([newProd, ...data]);
              setEditingProduct(newProd);
              info('已创建空白商品模板，可在抽屉中补充详细 SKU 规格');
            }}
          >
            新建商品 (SPU)
          </Button>
        }
      />

      {/* 数据表格 */}
      <DataTable<ProductRecord>
        columns={columns}
        dataSource={filteredData}
        rowKey={(r) => r.id}
        selectable
        selectedRowKeys={selectedKeys}
        onSelectChange={setSelectedKeys}
        density={density}
        emptyText="暂无匹配商品"
        pagination={{
          current: 1,
          pageSize: 10,
          total: filteredData.length,
          onChange: () => {},
        }}
      />

      {/* 商品及 SKU 编辑抽屉 */}
      <Drawer
        isOpen={!!editingProduct}
        onClose={() => setEditingProduct(null)}
        title={editingProduct ? `商品编辑 · ${editingProduct.spuCode}` : ''}
        subtitle="修改基本信息、多规格SKU矩阵与价格库存"
        width="xl"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" size="sm" onClick={() => setEditingProduct(null)}>
              取消
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveProduct}>
              保存更改并生效
            </Button>
          </div>
        }
      >
        {editingProduct && (
          <div className="space-y-6">
            {/* 分区1：基本参数 */}
            <div className="enterprise-card p-4 space-y-3">
              <h5 className="text-xs font-bold text-[var(--console-text)] border-b border-[var(--console-border)] pb-2">
                1. 基础信息
              </h5>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input
                  label="商品标题"
                  value={editingProduct.title}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, title: e.target.value })
                  }
                />
                <Input
                  label="SPU 唯一识别码"
                  value={editingProduct.spuCode}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, spuCode: e.target.value })
                  }
                />
                <Input
                  label="所属类目"
                  value={editingProduct.category}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, category: e.target.value })
                  }
                />
                <Input
                  label="品牌名称"
                  value={editingProduct.brand}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, brand: e.target.value })
                  }
                />
              </div>
            </div>

            {/* 分区2：价格与库存 */}
            <div className="enterprise-card p-4 space-y-3">
              <h5 className="text-xs font-bold text-[var(--console-text)] border-b border-[var(--console-border)] pb-2">
                2. 价格与库存基准
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="基准销售价 (￥)"
                  type="number"
                  value={editingProduct.basePrice}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      basePrice: parseFloat(e.target.value) || 0,
                    })
                  }
                />
                <Input
                  label="划线市场价 (￥)"
                  type="number"
                  value={editingProduct.marketPrice}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      marketPrice: parseFloat(e.target.value) || 0,
                    })
                  }
                />
                <Input
                  label="总库存量"
                  type="number"
                  value={editingProduct.totalStock}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      totalStock: parseInt(e.target.value) || 0,
                    })
                  }
                />
              </div>
            </div>

            {/* 分区3：SKU 多规格矩阵表 (Medusa Style) */}
            <div className="enterprise-card p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--console-border)] pb-2">
                <div>
                  <h5 className="text-xs font-bold text-[var(--console-text)]">3. 多规格 SKU 矩阵</h5>
                  <p className="text-[11px] text-[var(--console-text-muted)]">
                    精确管理各规格条形码、独立售价与仓储配额
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const newSku = {
                      skuId: `SKU-${Date.now().toString().slice(-4)}`,
                      spec: '自定义新规格',
                      price: editingProduct.basePrice,
                      stock: 100,
                      barcode: '69700000000',
                    };
                    setEditingProduct({
                      ...editingProduct,
                      skus: [...editingProduct.skus, newSku],
                    });
                  }}
                >
                  + 添加新规格 SKU
                </Button>
              </div>

              <div className="border border-[var(--console-border-strong)] rounded-[2px] overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--console-canvas)] border-b border-[var(--console-border-strong)] text-[var(--console-text-secondary)]">
                    <tr>
                      <th className="p-2 font-medium">SKU 编码</th>
                      <th className="p-2 font-medium">规格描述</th>
                      <th className="p-2 font-medium text-right">独立售价 (￥)</th>
                      <th className="p-2 font-medium text-right">库存量</th>
                      <th className="p-2 font-medium">商品条形码</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--console-border)] bg-[var(--console-surface)] font-mono">
                    {editingProduct.skus.map((sku, idx) => (
                      <tr key={sku.skuId} className="hover:bg-[var(--console-canvas)]">
                        <td className="p-2 text-[var(--console-brand)] font-semibold">{sku.skuId}</td>
                        <td className="p-2 font-sans">{sku.spec}</td>
                        <td className="p-2 text-right tabular-nums">￥{sku.price.toFixed(2)}</td>
                        <td className="p-2 text-right tabular-nums">{sku.stock}</td>
                        <td className="p-2 text-[var(--console-text-muted)] text-[11px]">{sku.barcode}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
