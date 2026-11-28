import type { ISchema } from '@openarp/shared';

export function slugify(text: string): string {
  if (!text) return 'item';
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'item';
}

export interface FieldMeta {
  name: string;
  type: string;
  title?: string;
  allowNull?: boolean;
  unique?: boolean;
  defaultValue?: any;
  target?: string;
  foreignKey?: string;
  enumOptions?: Array<{ label: string; value: string; color?: string }>;
}

export interface ArchetypeOptions {
  collectionName?: string;
  fields?: FieldMeta[];
  relatedCollections?: Array<{ name: string; title: string; foreignKey?: string }>;
  appId?: string;
}

/**
 * 1. LIST PAGE ARCHETYPE (List Query & Actions Page)
 * FilterBlock + Action Bar (New Drawer, Batch Delete, Export) + High-Fidelity Table
 */
export function generateListPageSchema(title: string, options: ArchetypeOptions = {}): ISchema {
  const { collectionName, fields = [] } = options;
  const pageUid = `page_list_${slugify(title)}_${Math.random().toString(36).slice(2, 7)}`;

  // Build Table Columns
  const columns: any[] = [{ title: 'ID', dataIndex: 'id', key: 'id', width: 80 }];
  const formFields: Record<string, any> = {};
  let fieldIdx = 1;

  if (fields.length > 0) {
    fields.forEach((f) => {
      if (f.name === 'id') return;
      const nameLower = f.name.toLowerCase();

      const colProps: any = {
        title: f.title || f.name,
        dataIndex: f.name,
        key: f.name,
      };

      if (f.type === 'float' || f.type === 'integer' || f.type === 'decimal' || nameLower.includes('amount') || nameLower.includes('price') || nameLower.includes('cost')) {
        colProps.render = 'Amount';
      } else if (f.type === 'date' || f.type === 'datetime' || nameLower.includes('date') || nameLower.includes('at')) {
        colProps.render = 'DateTime';
      } else if (nameLower.includes('status') || nameLower.includes('stage') || nameLower.includes('state') || f.enumOptions) {
        colProps.render = 'Badge';
      } else if (f.type === 'boolean') {
        colProps.render = 'Tag';
      }
      columns.push(colProps);

      // Single record create form fields (skip hasMany)
      if (f.type !== 'hasMany') {
        let component = 'Input';
        const componentProps: any = {};

        if (f.type === 'boolean') {
          component = 'Checkbox';
        } else if (f.type === 'integer' || f.type === 'float' || f.type === 'decimal') {
          component = 'NumberInput';
        } else if (f.type === 'date' || f.type === 'datetime') {
          component = 'DatePicker';
        } else if (f.type === 'text') {
          component = 'TextArea';
        } else if (f.type === 'belongsTo') {
          component = 'AssociationField';
          componentProps.placeholder = `Select ${f.title || f.name}`;
          componentProps.collection = f.target;
          componentProps.labelField = 'name';
          componentProps.valueField = 'id';
        } else if (f.enumOptions && f.enumOptions.length > 0) {
          component = 'Select';
          componentProps.options = f.enumOptions;
        }

        const validators: any[] = [];
        if (f.allowNull === false) {
          validators.push({ required: true, message: `${f.title || f.name} is required` });
        }

        formFields[f.name] = {
          type: f.type === 'integer' || f.type === 'float' || f.type === 'decimal' ? 'number' : (f.type === 'boolean' ? 'boolean' : 'string'),
          'x-uid': `field_${slugify(title)}_${f.name}`,
          title: f.title || f.name,
          'x-decorator': 'FormItem',
          'x-component': component,
          'x-component-props': componentProps,
          'x-validator': validators.length > 0 ? validators : undefined,
          'x-index': fieldIdx++,
        };
      }
    });
  } else {
    columns.push({ title: 'Name', dataIndex: 'name', key: 'name' });
    formFields['name'] = {
      type: 'string',
      'x-uid': `field_${slugify(title)}_name`,
      title: 'Name',
      'x-decorator': 'FormItem',
      'x-component': 'Input',
      'x-validator': [{ required: true, message: 'Name is required' }],
      'x-index': fieldIdx++,
    };
  }

  columns.push({ title: 'Created At', dataIndex: 'createdAt', key: 'createdAt', render: 'DateTime' });

  // Add Action buttons inside Table rows (Actions column)
  columns.push({
    title: 'Actions',
    key: 'actions',
    render: 'RowActions',
    actions: [
      { name: 'edit', title: 'Edit', type: 'openDrawer' },
      { name: 'delete', title: 'Delete', type: 'destroy', danger: true },
    ],
  });

  // Filter fields
  const filterFieldsList = fields
    .filter((f) => f.type !== 'hasMany' && f.type !== 'jsonb' && f.type !== 'text')
    .slice(0, 6)
    .map((f) => ({
      name: f.name,
      title: f.title || f.name,
      type: f.type === 'belongsTo' ? 'string' : f.type,
      options: f.enumOptions,
    }));

  return {
    type: 'void',
    'x-uid': pageUid,
    'x-component': 'Page',
    'x-component-props': { title },
    properties: {
      filterPanel: {
        type: 'void',
        'x-uid': `filter_${slugify(title)}`,
        'x-component': 'FilterBlock',
        'x-index': 10,
        'x-component-props': {
          collection: collectionName,
          fields: filterFieldsList,
        },
        style: { marginBottom: 16 },
      },
      grid: {
        type: 'void',
        'x-uid': `grid_${slugify(title)}`,
        'x-component': 'Grid',
        'x-index': 20,
        properties: {
          col1: {
            type: 'void',
            'x-uid': `gridCol_${slugify(title)}_1`,
            'x-component': 'Grid.Column',
            'x-component-props': { span: 24 },
            properties: {
              tableCard: {
                type: 'void',
                'x-uid': `card_${slugify(title)}`,
                'x-component': 'CardItem',
                'x-component-props': { title: `${title} List` },
                properties: collectionName
                  ? {
                      actionBar: {
                        type: 'void',
                        'x-uid': `actionBar_${slugify(title)}`,
                        'x-component': 'Space',
                        'x-index': 10,
                        style: { marginBottom: 16 },
                        properties: {
                          createDrawer: {
                            type: 'void',
                            'x-uid': `actionCreateDrawer_${slugify(title)}`,
                            'x-component': 'ActionDrawer',
                            'x-component-props': {
                              triggerText: 'New Record',
                              triggerType: 'primary',
                              drawerTitle: `New ${title}`,
                            },
                            properties: {
                              createForm: {
                                type: 'object',
                                'x-uid': `createForm_${slugify(title)}`,
                                'x-component': 'Form',
                                'x-component-props': {
                                  collection: collectionName,
                                  layout: 'vertical',
                                },
                                properties: {
                                  ...formFields,
                                  actions: {
                                    type: 'void',
                                    'x-uid': `formActions_${slugify(title)}`,
                                    'x-component': 'Space',
                                    style: { marginTop: 24, display: 'flex', justifyContent: 'flex-end' },
                                    'x-index': 100,
                                    properties: {
                                      submit: {
                                        type: 'void',
                                        'x-uid': `actionSubmit_${slugify(title)}`,
                                        'x-component': 'Action',
                                        'x-component-props': { title: 'Submit', type: 'primary', htmlType: 'submit' },
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                          deleteBatch: {
                            type: 'void',
                            'x-uid': `actionDeleteBatch_${slugify(title)}`,
                            'x-component': 'Action',
                            'x-component-props': {
                              title: 'Batch Delete',
                              danger: true,
                              action: 'destroy',
                              collection: collectionName,
                              confirmTitle: 'Are you sure you want to delete selected items? This action cannot be undone.',
                            },
                          },
                          exportAction: {
                            type: 'void',
                            'x-uid': `actionExport_${slugify(title)}`,
                            'x-component': 'Action',
                            'x-component-props': {
                              title: 'Export Data',
                              action: 'export',
                              collection: collectionName,
                            },
                          },
                        },
                      },
                      table: {
                        type: 'array',
                        'x-uid': `table_${slugify(title)}`,
                        'x-component': 'Table',
                        'x-index': 20,
                        'x-component-props': {
                          collection: collectionName,
                          rowKey: 'id',
                          columns,
                          rowSelection: true,
                          pagination: { pageSize: 15 },
                        },
                      },
                    }
                  : {},
              },
            },
          },
        },
      },
    },
  };
}

/**
 * 2. DETAIL PAGE ARCHETYPE (Entity Detail & Aggregation Page)
 * Entity Header Summary + Field Grid Card + Related Tabs + Audit Timeline
 */
export function generateDetailPageSchema(title: string, options: ArchetypeOptions = {}): ISchema {
  const { collectionName, fields = [], relatedCollections = [] } = options;
  const pageUid = `page_detail_${slugify(title)}_${Math.random().toString(36).slice(2, 7)}`;

  // Build detail description items
  const descItems: Record<string, any> = {};
  fields.forEach((f, idx) => {
    descItems[f.name] = {
      type: 'void',
      'x-component': 'Descriptions.Item',
      'x-component-props': { label: f.title || f.name },
      'x-index': idx + 1,
      properties: {
        val: {
          type: 'string',
          'x-component': 'Input',
          'x-component-props': { readPretty: true },
        },
      },
    };
  });

  // Build tab panes for related sub-collections if any
  const tabProperties: Record<string, any> = {};
  if (relatedCollections.length > 0) {
    relatedCollections.forEach((rc, idx) => {
      const tabKey = `tab_${slugify(rc.name)}`;
      tabProperties[tabKey] = {
        type: 'void',
        'x-component': 'Tabs.TabPane',
        'x-component-props': { tab: rc.title },
        'x-index': idx + 1,
        properties: {
          subTable: {
            type: 'array',
            'x-component': 'Table',
            'x-component-props': {
              collection: rc.name,
              rowKey: 'id',
              pagination: { pageSize: 5 },
            },
          },
        },
      };
    });
  }

  return {
    type: 'void',
    'x-uid': pageUid,
    'x-component': 'Page',
    'x-component-props': { title: `${title} Details` },
    properties: {
      grid: {
        type: 'void',
        'x-component': 'Grid',
        properties: {
          colHeader: {
            type: 'void',
            'x-component': 'Grid.Column',
            'x-component-props': { span: 24 },
            properties: {
              headerCard: {
                type: 'void',
                'x-component': 'CardItem',
                'x-component-props': { title: 'General Overview' },
                properties: {
                  descBlock: {
                    type: 'void',
                    'x-component': 'Descriptions',
                    'x-component-props': {
                      column: 3,
                      bordered: true,
                      collection: collectionName,
                    },
                    properties: descItems,
                  },
                },
              },
            },
          },
          ...(relatedCollections.length > 0
            ? {
                colTabs: {
                  type: 'void',
                  'x-component': 'Grid.Column',
                  'x-component-props': { span: 24 },
                  style: { marginTop: 16 },
                  properties: {
                    tabsCard: {
                      type: 'void',
                      'x-component': 'CardItem',
                      'x-component-props': { title: 'Related Business Data' },
                      properties: {
                        tabs: {
                          type: 'void',
                          'x-component': 'Tabs',
                          properties: tabProperties,
                        },
                      },
                    },
                  },
                },
              }
            : {}),
        },
      },
    },
  };
}

/**
 * 3. DASHBOARD PAGE ARCHETYPE (Intelligent Dynamic Dashboard)
 * Dynamically figures out KPIs and Charts based on actual collection fields!
 */
export function generateDashboardPageSchema(title: string, options: ArchetypeOptions = {}): ISchema {
  const { collectionName, fields = [] } = options;
  const pageUid = `page_dashboard_${slugify(title)}_${Math.random().toString(36).slice(2, 7)}`;

  // Find amount/price field
  const amountField = fields.find(
    (f) =>
      f.type === 'decimal' ||
      f.type === 'float' ||
      f.name.toLowerCase().includes('amount') ||
      f.name.toLowerCase().includes('price') ||
      f.name.toLowerCase().includes('total')
  );

  // Find status field
  const statusField = fields.find(
    (f) =>
      f.name.toLowerCase().includes('status') ||
      f.name.toLowerCase().includes('stage') ||
      f.name.toLowerCase().includes('type') ||
      (f.enumOptions && f.enumOptions.length > 0)
  );

  // Dynamic KPI Cards
  const kpi1Title = amountField ? `Total ${amountField.title || 'Amount'}` : 'Total Records';
  const kpi2Title = statusField ? `${statusField.title || 'Status'} Monitor` : 'Active Items';
  const kpi3Title = 'New This Month';
  const kpi4Title = 'Fulfillment Rate';

  return {
    type: 'void',
    'x-uid': pageUid,
    'x-component': 'Page',
    'x-component-props': { title },
    properties: {
      gridTop: {
        type: 'void',
        'x-component': 'Grid',
        'x-component-props': { cols: 4 },
        properties: {
          statCard1: {
            type: 'void',
            'x-component': 'CardItem',
            'x-component-props': { title: kpi1Title },
            properties: {
              stat1: {
                type: 'void',
                'x-component': 'Statistic',
                'x-component-props': {
                  title: kpi1Title,
                  collection: collectionName,
                  field: amountField ? amountField.name : 'id',
                  aggregation: amountField ? 'sum' : 'count',
                  format: amountField ? 'currency' : 'number',
                  trend: 'up',
                  trendValue: '+12.5%',
                  gradientType: 'blue',
                },
              },
            },
          },
          statCard2: {
            type: 'void',
            'x-component': 'CardItem',
            'x-component-props': { title: kpi2Title },
            properties: {
              stat2: {
                type: 'void',
                'x-component': 'Statistic',
                'x-component-props': {
                  title: kpi2Title,
                  collection: collectionName,
                  aggregation: 'count',
                  trend: 'up',
                  trendValue: '+8.3%',
                  gradientType: 'green',
                },
              },
            },
          },
          statCard3: {
            type: 'void',
            'x-component': 'CardItem',
            'x-component-props': { title: kpi3Title },
            properties: {
              stat3: {
                type: 'void',
                'x-component': 'Statistic',
                'x-component-props': {
                  title: kpi3Title,
                  collection: collectionName,
                  aggregation: 'count',
                  trend: 'up',
                  trendValue: '+15.2%',
                  gradientType: 'orange',
                },
              },
            },
          },
          statCard4: {
            type: 'void',
            'x-component': 'CardItem',
            'x-component-props': { title: kpi4Title },
            properties: {
              stat4: {
                type: 'void',
                'x-component': 'Statistic',
                'x-component-props': {
                  title: kpi4Title,
                  value: '96.8%',
                  trend: 'none',
                  gradientType: 'cyan',
                },
              },
            },
          },
        },
      },
      gridMid: {
        type: 'void',
        'x-component': 'Grid',
        style: { marginTop: 16 },
        properties: {
          colChart1: {
            type: 'void',
            'x-component': 'Grid.Column',
            'x-component-props': { span: 16 },
            properties: {
              trendChartCard: {
                type: 'void',
                'x-component': 'CardItem',
                'x-component-props': { title: 'Business Growth Trend' },
                properties: {
                  chart1: {
                    type: 'void',
                    'x-component': 'SmartChartBlock',
                    'x-component-props': {
                      title: 'Monthly Trend Analysis',
                      collection: collectionName,
                      chartType: 'line',
                      dimensionField: 'createdAt',
                      metricField: amountField ? amountField.name : 'id',
                    },
                  },
                },
              },
            },
          },
          colChart2: {
            type: 'void',
            'x-component': 'Grid.Column',
            'x-component-props': { span: 8 },
            properties: {
              distChartCard: {
                type: 'void',
                'x-component': 'CardItem',
                'x-component-props': { title: statusField ? `${statusField.title} Distribution` : 'Composition Share' },
                properties: {
                  chart2: {
                    type: 'void',
                    'x-component': 'SmartChartBlock',
                    'x-component-props': {
                      title: 'Status Distribution Breakdown',
                      collection: collectionName,
                      chartType: 'donut',
                      dimensionField: statusField ? statusField.name : 'status',
                      metricField: 'id',
                    },
                  },
                },
              },
            },
          },
        },
      },
      gridBottom: {
        type: 'void',
        'x-component': 'Grid',
        style: { marginTop: 16 },
        properties: {
          colRecent: {
            type: 'void',
            'x-component': 'Grid.Column',
            'x-component-props': { span: 24 },
            properties: {
              tableCard: {
                type: 'void',
                'x-component': 'CardItem',
                'x-component-props': { title: 'Recent Activity Stream' },
                properties: collectionName
                  ? {
                      table: {
                        type: 'array',
                        'x-component': 'Table',
                        'x-component-props': {
                          collection: collectionName,
                          rowKey: 'id',
                          pageSize: 5,
                        },
                      },
                    }
                  : {},
              },
            },
          },
        },
      },
    },
  };
}

/**
 * 4. KANBAN PAGE ARCHETYPE (Kanban Collaboration Page)
 */
export function generateKanbanPageSchema(title: string, options: ArchetypeOptions = {}): ISchema {
  const { collectionName, fields = [] } = options;
  const pageUid = `page_kanban_${slugify(title)}_${Math.random().toString(36).slice(2, 7)}`;

  // Find status/stage field
  const statusField = fields.find(
    (f) =>
      f.name.toLowerCase().includes('status') ||
      f.name.toLowerCase().includes('stage') ||
      f.name.toLowerCase().includes('state')
  );

  const columns = statusField?.enumOptions
    ? statusField.enumOptions.map((opt) => ({
        key: opt.value,
        title: opt.label,
        color: opt.color || '#e6f4ff',
      }))
    : [
        { key: 'todo', title: 'To Do', color: '#f5f5f5' },
        { key: 'in_progress', title: 'In Progress', color: '#e6f4ff' },
        { key: 'done', title: 'Done', color: '#f6ffed' },
      ];

  return {
    type: 'void',
    'x-uid': pageUid,
    'x-component': 'Page',
    'x-component-props': { title },
    properties: {
      grid: {
        type: 'void',
        'x-component': 'Grid',
        properties: {
          col1: {
            type: 'void',
            'x-component': 'Grid.Column',
            'x-component-props': { span: 24 },
            properties: {
              kanbanCard: {
                type: 'void',
                'x-component': 'CardItem',
                'x-component-props': { title },
                properties: {
                  kanban: {
                    type: 'void',
                    'x-component': 'KanbanView',
                    'x-component-props': {
                      collection: collectionName,
                      groupBy: statusField ? statusField.name : 'status',
                      titleField: 'title',
                      descriptionField: 'description',
                      columns,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}

/**
 * 5. CALENDAR PAGE ARCHETYPE (Calendar Scheduling Page)
 */
export function generateCalendarPageSchema(title: string, options: ArchetypeOptions = {}): ISchema {
  const { collectionName, fields = [] } = options;
  const pageUid = `page_cal_${slugify(title)}_${Math.random().toString(36).slice(2, 7)}`;

  const dateField = fields.find(
    (f) =>
      f.type === 'date' ||
      f.type === 'datetime' ||
      f.name.toLowerCase().includes('date') ||
      f.name.toLowerCase().includes('time')
  );

  return {
    type: 'void',
    'x-uid': pageUid,
    'x-component': 'Page',
    'x-component-props': { title },
    properties: {
      grid: {
        type: 'void',
        'x-component': 'Grid',
        properties: {
          col1: {
            type: 'void',
            'x-component': 'Grid.Column',
            'x-component-props': { span: 24 },
            properties: {
              calCard: {
                type: 'void',
                'x-component': 'CardItem',
                'x-component-props': { title },
                properties: {
                  calendar: {
                    type: 'void',
                    'x-component': 'CalendarBlock',
                    'x-component-props': {
                      collection: collectionName,
                      dateField: dateField ? dateField.name : 'createdAt',
                      titleField: 'name',
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}

/**
 * 6. REPORT / PIVOT PAGE ARCHETYPE (Pivot & Report Page)
 */
export function generateReportPageSchema(title: string, options: ArchetypeOptions = {}): ISchema {
  const { collectionName, fields = [] } = options;
  const pageUid = `page_report_${slugify(title)}_${Math.random().toString(36).slice(2, 7)}`;

  const amountField = fields.find(
    (f) =>
      f.type === 'decimal' ||
      f.type === 'float' ||
      f.name.toLowerCase().includes('amount') ||
      f.name.toLowerCase().includes('price') ||
      f.name.toLowerCase().includes('total')
  );

  return {
    type: 'void',
    'x-uid': pageUid,
    'x-component': 'Page',
    'x-component-props': { title },
    properties: {
      filterPanel: {
        type: 'void',
        'x-component': 'FilterBlock',
        'x-index': 10,
        'x-component-props': {
          collection: collectionName,
          fields: fields.slice(0, 5).map((f) => ({ name: f.name, title: f.title || f.name, type: f.type })),
        },
        style: { marginBottom: 16 },
      },
      gridSummary: {
        type: 'void',
        'x-component': 'Grid',
        'x-component-props': { cols: 3 },
        properties: {
          col1: {
            type: 'void',
            'x-component': 'CardItem',
            'x-component-props': { title: 'Total Items' },
            properties: {
              stat1: {
                type: 'void',
                'x-component': 'Statistic',
                'x-component-props': { collection: collectionName, aggregation: 'count' },
              },
            },
          },
          col2: {
            type: 'void',
            'x-component': 'CardItem',
            'x-component-props': { title: amountField ? `${amountField.title} Total` : 'Total Calculated' },
            properties: {
              stat2: {
                type: 'void',
                'x-component': 'Statistic',
                'x-component-props': {
                  collection: collectionName,
                  field: amountField ? amountField.name : 'id',
                  aggregation: amountField ? 'sum' : 'count',
                  format: amountField ? 'currency' : 'number',
                },
              },
            },
          },
          col3: {
            type: 'void',
            'x-component': 'CardItem',
            'x-component-props': { title: 'Data Completeness' },
            properties: {
              stat3: {
                type: 'void',
                'x-component': 'Statistic',
                'x-component-props': { value: '99.4%', trend: 'none' },
              },
            },
          },
        },
      },
      gridTable: {
        type: 'void',
        'x-component': 'Grid',
        style: { marginTop: 16 },
        properties: {
          colMain: {
            type: 'void',
            'x-component': 'Grid.Column',
            'x-component-props': { span: 24 },
            properties: {
              reportCard: {
                type: 'void',
                'x-component': 'CardItem',
                'x-component-props': { title: `${title} Pivot Details` },
                properties: {
                  actionBar: {
                    type: 'void',
                    'x-component': 'Space',
                    style: { marginBottom: 16 },
                    properties: {
                      exportBtn: {
                        type: 'void',
                        'x-component': 'Action',
                        'x-component-props': { title: 'Export Full Excel Report', action: 'export', collection: collectionName },
                      },
                    },
                  },
                  table: {
                    type: 'array',
                    'x-component': 'Table',
                    'x-component-props': {
                      collection: collectionName,
                      rowKey: 'id',
                      pagination: { pageSize: 20 },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}

/**
 * 7. APPROVAL PAGE ARCHETYPE (Approval Workflow Page)
 */
export function generateApprovalPageSchema(title: string, options: ArchetypeOptions = {}): ISchema {
  const { collectionName } = options;
  const pageUid = `page_approval_${slugify(title)}_${Math.random().toString(36).slice(2, 7)}`;

  return {
    type: 'void',
    'x-uid': pageUid,
    'x-component': 'Page',
    'x-component-props': { title },
    properties: {
      grid: {
        type: 'void',
        'x-component': 'Grid',
        properties: {
          stepsCol: {
            type: 'void',
            'x-component': 'Grid.Column',
            'x-component-props': { span: 24 },
            properties: {
              stepCard: {
                type: 'void',
                'x-component': 'CardItem',
                'x-component-props': { title: 'Standard Approval SOP Stages' },
                properties: {
                  steps: {
                    type: 'void',
                    'x-component': 'StepsBlock',
                    'x-component-props': {
                      current: 1,
                      steps: [
                        { title: 'Submission', description: 'Applicant submits record' },
                        { title: 'Manager Review', description: 'Department head initial review' },
                        { title: 'Finance / Legal Audit', description: 'Compliance audit & signoff' },
                        { title: 'Archived & Effective', description: 'Committed to ledger' },
                      ],
                    },
                  },
                },
              },
            },
          },
          tableCol: {
            type: 'void',
            'x-component': 'Grid.Column',
            'x-component-props': { span: 24 },
            style: { marginTop: 16 },
            properties: {
              approvalTableCard: {
                type: 'void',
                'x-component': 'CardItem',
                'x-component-props': { title: 'Pending Approval Documents' },
                properties: {
                  table: {
                    type: 'array',
                    'x-component': 'Table',
                    'x-component-props': {
                      collection: collectionName,
                      rowKey: 'id',
                      columns: [
                        { title: 'ID', dataIndex: 'id', key: 'id' },
                        { title: 'Request Summary', dataIndex: 'title', key: 'title' },
                        { title: 'Applicant', dataIndex: 'applicant', key: 'applicant' },
                        { title: 'Status', dataIndex: 'status', key: 'status', render: 'Badge' },
                        {
                          title: 'Approval Actions',
                          key: 'op',
                          render: 'RowActions',
                          actions: [
                            { name: 'approve', title: 'Approve', type: 'submit' },
                            { name: 'reject', title: 'Reject', type: 'custom', danger: true },
                          ],
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}

/**
 * Master Page Schema Generator: Inspects title and metadata to select archetype.
 */
export function generatePageSchemaForArchetype(
  title: string,
  options: ArchetypeOptions = {}
): ISchema {
  const titleLower = title.toLowerCase();

  if (/dashboard|overview|cockpit|summary/i.test(titleLower)) {
    return generateDashboardPageSchema(title, options);
  }

  if (/report|pivot|analytics|statement|ledger/i.test(titleLower)) {
    return generateReportPageSchema(title, options);
  }

  if (/approval|review|workflow|pending/i.test(titleLower)) {
    return generateApprovalPageSchema(title, options);
  }

  if (/kanban|board|pipeline|backlog/i.test(titleLower)) {
    return generateKanbanPageSchema(title, options);
  }

  if (/calendar|schedule|timeline|roster/i.test(titleLower)) {
    return generateCalendarPageSchema(title, options);
  }

  if (/detail|profile|card|record/i.test(titleLower)) {
    return generateDetailPageSchema(title, options);
  }

  // Default is the enhanced list page
  return generateListPageSchema(title, options);
}
