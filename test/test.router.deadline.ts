import { ethers } from 'hardhat';
import { loadFixture, time } from '@nomicfoundation/hardhat-network-helpers';
import { expect } from 'chai';

// Router.ensure(deadline) is UniswapV2Router02's check:
// require(deadline >= block.timestamp, 'UniswapV2Router: EXPIRED')
// (Uniswap/v2-periphery contracts/UniswapV2Router02.sol). A call whose
// deadline has passed must revert instead of running at a later price.
describe('Router deadline', function () {
  async function deploy() {
    const [admin] = await ethers.getSigners();
    const factory = await (await ethers.getContractFactory('Factory'))
      .connect(admin)
      .deploy(admin.address);
    const weth = await (await ethers.getContractFactory('WETH'))
      .connect(admin)
      .deploy();
    const router = await (await ethers.getContractFactory('Router'))
      .connect(admin)
      .deploy(await factory.getAddress(), await weth.getAddress());
    const Token = await ethers.getContractFactory('Token');
    const tokenA = await Token.connect(admin).deploy(
      'tokenA',
      'ABC',
      '1000000000',
    );
    const tokenB = await Token.connect(admin).deploy(
      'tokenB',
      'DEF',
      '1000000000',
    );
    const routerAddress = await router.getAddress();
    await tokenA.approve(routerAddress, ethers.MaxUint256);
    await tokenB.approve(routerAddress, ethers.MaxUint256);
    return { admin, router, tokenA, tokenB };
  }

  async function addLiquidity(deadline: bigint) {
    const { admin, router, tokenA, tokenB } = await loadFixture(deploy);
    return router.addLiquidity(
      await tokenA.getAddress(),
      await tokenB.getAddress(),
      '1000000',
      '1000000',
      '0',
      '0',
      admin.address,
      deadline,
    );
  }

  it('reverts when the deadline has passed', async function () {
    const past = BigInt(await time.latest()) - 1n;
    await expect(addLiquidity(past)).to.be.revertedWith('Router: EXPIRED');
  });

  it('runs when the deadline is still ahead', async function () {
    const ahead = BigInt(await time.latest()) + 20n * 60n;
    await expect(addLiquidity(ahead)).not.to.be.reverted;
  });
});
