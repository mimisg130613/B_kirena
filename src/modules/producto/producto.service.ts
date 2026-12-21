import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Producto } from './entities/producto.entity';
import { Categoria } from '../categoria/entities/categoria.entity';
import { Repository } from 'typeorm';

@Injectable()
export class ProductoService implements OnModuleInit {
  constructor(
    @InjectRepository(Producto)
    private productoRepository: Repository<Producto>,
    @InjectRepository(Categoria)
    private categoriaRepository: Repository<Categoria>,
  ) {}

  async onModuleInit(): Promise<void> {
    const statements = [
      `ALTER TABLE "productos" ALTER COLUMN "precio" TYPE double precision`,
      `ALTER TABLE "productos" ADD COLUMN IF NOT EXISTS "marca" varchar(100) NOT NULL DEFAULT ''`,
      `ALTER TABLE "productos" ADD COLUMN IF NOT EXISTS "tipoPiel" varchar(100) NOT NULL DEFAULT 'Todo tipo de piel'`,
      `ALTER TABLE "productos" ADD COLUMN IF NOT EXISTS "contenido" varchar(50) NOT NULL DEFAULT ''`,
      `ALTER TABLE "productos" ADD COLUMN IF NOT EXISTS "estado" boolean NOT NULL DEFAULT true`,
      `ALTER TABLE "productos" ALTER COLUMN "image" TYPE text`,
    ];
    for (const sql of statements) {
      try {
        await this.productoRepository.manager.query(sql);
      } catch {
        // La tabla aún no existe o el cambio ya estaba aplicado: se ignora.
      }
    }
  }

  queryBuilder(alias: string) {
    return this.productoRepository.createQueryBuilder(alias);
  }

  private async resolveCategoria(dto: Partial<CreateProductoDto>): Promise<Categoria | undefined> {
    const catId = dto.categoriaId ?? dto.categoria_id;
    if (catId) {
      const foundById = await this.categoriaRepository.findOne({ where: { id: catId } });
      if (foundById) return foundById;
    }
    if (dto.categoria) {
      const foundByName = await this.categoriaRepository
        .createQueryBuilder('c')
        .where('LOWER(c.nombre) = :nombre', { nombre: dto.categoria.trim().toLowerCase() })
        .getOne();
      if (foundByName) return foundByName;
    }
    return undefined;
  }

  private toBool(value: unknown, fallback: boolean): boolean {
    if (value === undefined || value === null || value === '') return fallback;
    return value === true || value === 'true' || value === 1 || value === '1';
  }

  private toResponse(producto: Producto) {
    return {
      ...producto,
      imagen: producto.image,
      descripcion: producto.descripción,
      categoria_id: producto.categoria?.id ?? null,
    };
  }

  async create(createProductoDto: CreateProductoDto) {
    const categoria = await this.resolveCategoria(createProductoDto);
    const entity = this.productoRepository.create({
      nombre: createProductoDto.nombre.trim(),
      marca: (createProductoDto.marca ?? '').trim(),
      precio: Number(createProductoDto.precio ?? 0),
      stock: Math.max(0, Math.round(Number(createProductoDto.stock ?? 0))),
      tipoPiel: (createProductoDto.tipoPiel ?? 'Todo tipo de piel').trim(),
      contenido: (createProductoDto.contenido ?? '').trim(),
      estado: this.toBool(createProductoDto.estado, Number(createProductoDto.stock ?? 0) > 0),
      image: (createProductoDto.imagen ?? createProductoDto.image ?? '').trim(),
      descripción: (createProductoDto.descripcion ?? createProductoDto.descripción ?? '').trim(),
      ...(categoria ? { categoria } : {}),
    });

    const saved = await this.productoRepository.save(entity);
    const reloaded = await this.productoRepository.findOne({
      where: { id: saved.id },
      relations: { categoria: true },
    });
    return this.toResponse(reloaded ?? saved);
  }

  async findAll() {
    const items = await this.productoRepository.find({
      relations: { categoria: true },
      order: { id: 'ASC' },
    });
    return items.map((item) => this.toResponse(item));
  }

  async findOne(id: number) {
    const item = await this.productoRepository.findOne({
      where: { id },
      relations: { categoria: true },
    });
    if (!item) {
      throw new NotFoundException(`Producto #${id} no encontrado`);
    }
    return this.toResponse(item);
  }

  async update(id: number, updateProductoDto: UpdateProductoDto) {
    const existing = await this.productoRepository.findOne({
      where: { id },
      relations: { categoria: true },
    });
    if (!existing) {
      throw new NotFoundException(`Producto #${id} no encontrado`);
    }

    if (updateProductoDto.nombre !== undefined) {
      existing.nombre = updateProductoDto.nombre.trim();
    }
    if (updateProductoDto.marca !== undefined) {
      existing.marca = updateProductoDto.marca.trim();
    }
    if (updateProductoDto.tipoPiel !== undefined) {
      existing.tipoPiel = updateProductoDto.tipoPiel.trim();
    }
    if (updateProductoDto.contenido !== undefined) {
      existing.contenido = updateProductoDto.contenido.trim();
    }
    if (updateProductoDto.estado !== undefined) {
      existing.estado = this.toBool(updateProductoDto.estado, existing.estado);
    }
    if (updateProductoDto.precio !== undefined) {
      existing.precio = Number(updateProductoDto.precio);
    }
    if (updateProductoDto.stock !== undefined) {
      existing.stock = Math.max(0, Math.round(Number(updateProductoDto.stock)));
    }
    if (updateProductoDto.imagen !== undefined || updateProductoDto.image !== undefined) {
      existing.image = (updateProductoDto.imagen ?? updateProductoDto.image ?? '').trim();
    }
    if (updateProductoDto.descripcion !== undefined || updateProductoDto.descripción !== undefined) {
      existing.descripción = (
        updateProductoDto.descripcion ??
        updateProductoDto.descripción ??
        ''
      ).trim();
    }
    if (
      updateProductoDto.categoriaId !== undefined ||
      updateProductoDto.categoria_id !== undefined ||
      updateProductoDto.categoria !== undefined
    ) {
      const categoria = await this.resolveCategoria(updateProductoDto);
      if (categoria) {
        existing.categoria = categoria;
      }
    }

    const saved = await this.productoRepository.save(existing);
    return this.toResponse(saved);
  }

  async remove(id: number) {
    const existing = await this.productoRepository.findOne({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Producto #${id} no encontrado`);
    }
    await this.productoRepository.remove(existing);
    return { deleted: true, id };
  }
}
