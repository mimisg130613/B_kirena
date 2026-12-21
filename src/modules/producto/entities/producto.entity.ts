import { PedidoProducto } from "../../pedido/entities/pedidoproducto.entity";
import { Categoria } from "../../categoria/entities/categoria.entity";
import { Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";

@Entity('productos')

export class Producto {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column()
    nombre!: string;

    @Column({ type: 'varchar', length: 100, default: '' })
    marca!: string;

    @Column()
    precio!: number;

    @Column()
    stock!:number;

    @Column({ type: 'varchar', length: 100, default: 'Todo tipo de piel' })
    tipoPiel!: string;

    @Column({ type: 'varchar', length: 50, default: '' })
    contenido!: string;

    @Column({ type: 'boolean', default: true })
    estado!: boolean;

    @Column({ type: 'text' })
    image!:string;

    @Column()
    descripción!: string;

    @ManyToOne(()=>Categoria,(cat)=>cat.productos)
    categoria!: Categoria

    @OneToMany(()=>PedidoProducto, (pedprod)=>pedprod.producto)
    pedidoProducto!:PedidoProducto[];
}
