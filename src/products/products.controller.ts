import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { ProductsService } from './products.service';
import { ProductResponseDto } from './dto/product-response.dto';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'List all active products' })
  @ApiResponse({
    status: 200,
    description: 'Returns all active products sorted by sortOrder ASC',
    type: [ProductResponseDto],
  })
  async findAll(): Promise<ProductResponseDto[]> {
    return this.productsService.findAll();
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Get a single active product by ID' })
  @ApiParam({ name: 'id', description: 'Product ID (cuid)', example: 'clxxxxxxxxxxxxxxxx' })
  @ApiResponse({ status: 200, description: 'Returns the product', type: ProductResponseDto })
  @ApiResponse({ status: 404, description: 'Product not found or inactive' })
  async findOne(@Param('id') id: string): Promise<ProductResponseDto> {
    return this.productsService.findOne(id);
  }
}
