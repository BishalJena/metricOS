# MetricOS - Python Chart Generation Step
# Uses matplotlib to generate chart images from query data

import json
import base64
from io import BytesIO
from typing import Any

# Matplotlib with non-interactive backend for server
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

config = {
    "name": "GenerateChart",
    "type": "event",
    "subscribes": ["chart.generate"],
    "emits": [],
    "flows": ["analytics-chat"],
    "infrastructure": {
        "handler": {"timeout": 30}
    }
}

# Color palette for charts
COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16']

async def handler(input: dict, context: Any):
    """Generate chart from query data and update stream with base64 PNG"""
    
    chat_id = input.get("chatId", "")
    trace_id = input.get("traceId", "")
    data = input.get("data", [])
    chart_type = input.get("chartType", "bar")
    x_key = input.get("xKey", "")
    y_key = input.get("yKey", "")
    title = input.get("title", "Query Results")
    
    context.logger.info(f"Generating {chart_type} chart", {"chatId": chat_id, "rows": len(data)})
    
    if not data or len(data) == 0:
        context.logger.warn("No data to chart")
        return
    
    try:
        # Extract x and y values from data
        x_values = [row.get(x_key, str(i)) for i, row in enumerate(data)]
        y_values = []
        for row in data:
            val = row.get(y_key, 0)
            if isinstance(val, (int, float)):
                y_values.append(float(val))
            elif isinstance(val, str):
                try:
                    y_values.append(float(val))
                except:
                    y_values.append(0)
            else:
                y_values.append(0)
        
        # Create figure
        fig, ax = plt.subplots(figsize=(10, 6), facecolor='white')
        ax.set_facecolor('white')
        
        if chart_type == "bar":
            bars = ax.bar(range(len(x_values)), y_values, color=COLORS[:len(y_values)])
            ax.set_xticks(range(len(x_values)))
            ax.set_xticklabels(x_values, rotation=45, ha='right', fontsize=10)
            
            # Add value labels on bars
            for bar, val in zip(bars, y_values):
                height = bar.get_height()
                ax.annotate(f'{val:,.0f}',
                           xy=(bar.get_x() + bar.get_width() / 2, height),
                           xytext=(0, 3),
                           textcoords="offset points",
                           ha='center', va='bottom', fontsize=9)
        
        elif chart_type == "line":
            ax.plot(range(len(x_values)), y_values, marker='o', linewidth=2, 
                   color=COLORS[0], markersize=8, markerfacecolor='white', 
                   markeredgewidth=2, markeredgecolor=COLORS[0])
            ax.fill_between(range(len(x_values)), y_values, alpha=0.1, color=COLORS[0])
            ax.set_xticks(range(len(x_values)))
            ax.set_xticklabels(x_values, rotation=45, ha='right', fontsize=10)
            ax.grid(True, alpha=0.3, linestyle='--')
        
        elif chart_type == "pie":
            # Limit to 8 slices
            if len(y_values) > 8:
                sorted_pairs = sorted(zip(y_values, x_values), reverse=True)
                y_values = [p[0] for p in sorted_pairs[:7]]
                x_values = [p[1] for p in sorted_pairs[:7]]
                y_values.append(sum([p[0] for p in sorted_pairs[7:]]))
                x_values.append("Other")
            
            def autopct_format(pct):
                return f'{pct:.1f}%' if pct > 5 else ''
            
            wedges, texts, autotexts = ax.pie(y_values, labels=x_values, 
                                               colors=COLORS[:len(y_values)],
                                               autopct=autopct_format,
                                               startangle=90,
                                               wedgeprops={'edgecolor': 'white', 'linewidth': 2})
            for autotext in autotexts:
                autotext.set_fontsize(10)
                autotext.set_fontweight('bold')
        
        else:
            # Default to bar
            ax.bar(range(len(x_values)), y_values, color=COLORS[0])
            ax.set_xticks(range(len(x_values)))
            ax.set_xticklabels(x_values, rotation=45, ha='right')
        
        # Title and styling
        ax.set_title(title, fontsize=14, fontweight='bold', pad=15)
        
        if chart_type != "pie":
            ax.spines['top'].set_visible(False)
            ax.spines['right'].set_visible(False)
            ax.spines['left'].set_color('#e5e7eb')
            ax.spines['bottom'].set_color('#e5e7eb')
            ax.tick_params(colors='#6b7280')
            ax.set_ylabel(y_key.replace('_', ' ').title(), fontsize=11, color='#6b7280')
        
        plt.tight_layout()
        
        # Convert to base64 PNG
        buffer = BytesIO()
        plt.savefig(buffer, format='png', dpi=150, bbox_inches='tight',
                   facecolor='white', edgecolor='none')
        buffer.seek(0)
        chart_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')
        plt.close(fig)
        
        context.logger.info(f"Chart generated", {"size": len(chart_base64)})
        
        # Update stream with chart
        await context.streams.chatResponse.set(chat_id, trace_id, {
            "id": trace_id,
            "status": "complete",
            "statusMessage": "Done",
            "message": "",  # Keep existing message
            "sql": "",
            "dataJson": "",
            "chart": f"data:image/png;base64,{chart_base64}",
            "error": "",
            "updatedAt": ""
        })
        
    except Exception as e:
        context.logger.error(f"Chart generation failed: {str(e)}")
        # Don't update stream on error - let frontend use Recharts fallback
