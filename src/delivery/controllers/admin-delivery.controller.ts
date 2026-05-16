import { Controller, Get, NotFoundException, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../../common/guards/roles.guard';
import { AdminRole } from '../../common/enums/user-role.enum';
import { DeliveryProviderRegistryService } from '../services/delivery-provider-registry.service';
import { DeliveryProviderFactoryService } from '../services/delivery-provider-factory.service';
import { DeliveryProviderType } from '../enums/delivery-provider-type.enum';

@ApiTags('Admin Delivery')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/delivery')
export class AdminDeliveryController {
  constructor(
    private readonly registry: DeliveryProviderRegistryService,
    private readonly factory: DeliveryProviderFactoryService,
  ) {}

  @Get('providers')
  @ApiOperation({ summary: 'List all registered delivery providers with capabilities and health' })
  @ApiResponse({ status: 200, description: 'Provider list' })
  async listProviders() {
    const providers = this.registry.getAllProviders();
    const defaultType = this.factory.getDefaultProviderType();

    return Promise.all(
      providers.map(async (p) => {
        const info = p.getProviderInfo();
        const capabilities = p.getCapabilities();
        const health = await p.getHealthStatus().catch(() => ({
          status: 'UNKNOWN',
          checkedAt: new Date(),
        }));
        return {
          ...info,
          isDefault: info.type === defaultType,
          capabilities,
          health,
        };
      }),
    );
  }

  @Get('providers/:type')
  @ApiOperation({ summary: 'Get delivery provider detail by type' })
  @ApiParam({ name: 'type', description: 'Provider type (e.g. MOCK, TELEGRAM_REAL)' })
  @ApiResponse({ status: 200, description: 'Provider detail' })
  @ApiResponse({ status: 404, description: 'Provider not found' })
  async getProvider(@Param('type') type: string) {
    const providerType = type.toUpperCase() as DeliveryProviderType;
    const provider = this.registry.getProvider(providerType);
    if (!provider) {
      throw new NotFoundException(`Delivery provider not found: ${type}`);
    }

    const info = provider.getProviderInfo();
    const capabilities = provider.getCapabilities();
    const health = await provider.getHealthStatus().catch(() => ({
      status: 'UNKNOWN',
      checkedAt: new Date(),
    }));

    return {
      ...info,
      isDefault: info.type === this.factory.getDefaultProviderType(),
      supportsStars: provider.supportsStarsDelivery(),
      supportsPremium: provider.supportsPremiumDelivery(),
      capabilities,
      health,
    };
  }
}
